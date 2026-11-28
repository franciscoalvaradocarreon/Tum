package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ProjectPlanningService {

    private final ProjectVersionRepository versionRepository;
    private final ProjectComponentRepository componentRepository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public ProjectPlanningService(
            ProjectVersionRepository versionRepository,
            ProjectComponentRepository componentRepository,
            ProjectRepository projectRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.versionRepository = versionRepository;
        this.componentRepository = componentRepository;
        this.projectRepository = projectRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @Transactional
    public BootstrapDto createVersion(
            AuthPrincipal principal,
            UUID projectId,
            ProjectDtos.VersionRequest request
    ) {
        Project project = requireManager(principal, projectId);
        String name = validateName(request.name(), 80);
        if (versionRepository.existsByProjectIdAndNameIgnoreCase(projectId, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe una versión con ese nombre.");
        }
        validateDates(request);

        int position = versionRepository.findAllByProjectIdOrderByPositionAsc(projectId).stream()
                .mapToInt(ProjectVersion::getPosition)
                .max()
                .orElse(0) + 1;

        ProjectVersion version = new ProjectVersion();
        version.setProject(project);
        version.setName(name);
        version.setDescription(request.description() == null ? "" : request.description().trim());
        version.setStartDate(request.startDate());
        version.setReleaseDate(request.releaseDate());
        version.setReleased(Boolean.TRUE.equals(request.released()));
        version.setPosition(position);
        version.setCreatedAt(Instant.now());
        versionRepository.save(version);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto updateVersion(
            AuthPrincipal principal,
            UUID projectId,
            UUID versionId,
            ProjectDtos.VersionRequest request
    ) {
        requireManager(principal, projectId);
        ProjectVersion version = versionRepository.findByIdAndProjectId(versionId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La versión no existe."));
        String name = validateName(request.name(), 80);
        boolean duplicate = versionRepository.findAllByProjectIdOrderByPositionAsc(projectId).stream()
                .anyMatch(item -> !item.getId().equals(versionId) && item.getName().equalsIgnoreCase(name));
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe una versión con ese nombre.");
        }
        validateDates(request);
        version.setName(name);
        version.setDescription(request.description() == null ? "" : request.description().trim());
        version.setStartDate(request.startDate());
        version.setReleaseDate(request.releaseDate());
        version.setReleased(Boolean.TRUE.equals(request.released()));
        versionRepository.save(version);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto deleteVersion(AuthPrincipal principal, UUID projectId, UUID versionId) {
        requireManager(principal, projectId);
        ProjectVersion version = versionRepository.findByIdAndProjectId(versionId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La versión no existe."));
        versionRepository.delete(version);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto createComponent(
            AuthPrincipal principal,
            UUID projectId,
            ProjectDtos.ComponentRequest request
    ) {
        Project project = requireManager(principal, projectId);
        String name = validateName(request.name(), 80);
        if (componentRepository.existsByProjectIdAndNameIgnoreCase(projectId, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un componente con ese nombre.");
        }
        ProjectComponent component = new ProjectComponent();
        component.setProject(project);
        component.setName(name);
        component.setDescription(request.description() == null ? "" : request.description().trim());
        component.setCreatedAt(Instant.now());
        componentRepository.save(component);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto updateComponent(
            AuthPrincipal principal,
            UUID projectId,
            UUID componentId,
            ProjectDtos.ComponentRequest request
    ) {
        requireManager(principal, projectId);
        ProjectComponent component = componentRepository.findByIdAndProjectId(componentId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El componente no existe."));
        String name = validateName(request.name(), 80);
        boolean duplicate = componentRepository.findAllByProjectIdOrderByNameAsc(projectId).stream()
                .anyMatch(item -> !item.getId().equals(componentId) && item.getName().equalsIgnoreCase(name));
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un componente con ese nombre.");
        }
        component.setName(name);
        component.setDescription(request.description() == null ? "" : request.description().trim());
        componentRepository.save(component);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto deleteComponent(AuthPrincipal principal, UUID projectId, UUID componentId) {
        requireManager(principal, projectId);
        ProjectComponent component = componentRepository.findByIdAndProjectId(componentId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El componente no existe."));
        componentRepository.delete(component);
        return snapshot(principal);
    }

    private BootstrapDto snapshot(AuthPrincipal principal) {
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    private Project requireManager(AuthPrincipal principal, UUID projectId) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireManager(projectId, principal.userId());
        return project;
    }

    private String validateName(String value, int max) {
        if (value == null || value.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un nombre.");
        }
        String name = value.trim();
        if (name.length() > max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El nombre es demasiado largo.");
        }
        return name;
    }

    private void validateDates(ProjectDtos.VersionRequest request) {
        if (request.startDate() != null
                && request.releaseDate() != null
                && request.releaseDate().isBefore(request.startDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La entrega no puede ser anterior al inicio.");
        }
    }
}
