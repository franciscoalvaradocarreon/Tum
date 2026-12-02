package com.tum.filter;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectRole;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class SavedFilterService {

    private final SavedFilterRepository repository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccess;
    private final UserRepository userRepository;

    public SavedFilterService(
            SavedFilterRepository repository,
            ProjectRepository projectRepository,
            ProjectAccessService projectAccess,
            UserRepository userRepository
    ) {
        this.repository = repository;
        this.projectRepository = projectRepository;
        this.projectAccess = projectAccess;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<FilterDto> list(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        return repository.findAllByProjectIdOrderByCreatedAtDesc(projectId).stream()
                .map(this::dto)
                .toList();
    }

    @Transactional
    public FilterDto create(AuthPrincipal principal, UUID projectId, FilterRequest request) {
        Project project = project(principal, projectId);
        projectAccess.requireEditor(projectId, principal.userId());
        if (request.name() == null || request.name().isBlank() || request.query() == null || request.query().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El filtro necesita nombre y consulta.");
        }
        SavedFilter filter = new SavedFilter();
        filter.setProject(project);
        filter.setName(request.name().trim().substring(0, Math.min(request.name().trim().length(), 80)));
        filter.setQuery(request.query().trim().substring(0, Math.min(request.query().trim().length(), 500)));
        filter.setCreatedBy(userRepository.findById(principal.userId()).orElse(null));
        filter.setCreatedAt(Instant.now());
        return dto(repository.save(filter));
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID projectId, UUID filterId) {
        project(principal, projectId);
        SavedFilter filter = repository.findById(filterId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El filtro no existe."));
        if (!filter.getProject().getId().equals(projectId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El filtro no existe.");
        }
        boolean owner = filter.getCreatedBy() != null && filter.getCreatedBy().getId().equals(principal.userId());
        boolean manager = projectAccess.role(projectId, principal.userId()) == ProjectRole.manager;
        if (!owner && !manager) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien creó el filtro o un manager puede eliminarlo.");
        }
        repository.delete(filter);
    }

    private Project project(AuthPrincipal principal, UUID projectId) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(projectId, principal.userId());
        return project;
    }

    private FilterDto dto(SavedFilter filter) {
        return new FilterDto(
                filter.getId(),
                filter.getName(),
                filter.getQuery(),
                filter.getCreatedBy() == null ? null : filter.getCreatedBy().getName()
        );
    }

    public record FilterRequest(String name, String query) {
    }

    public record FilterDto(UUID id, String name, String query, String createdByName) {
    }
}
