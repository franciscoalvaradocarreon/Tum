package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.issue.IssueType;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ProjectIssueTypeService {

    private static final List<String[]> DEFAULTS = List.of(
            new String[]{"Épica", "epic"},
            new String[]{"Historia", "story"},
            new String[]{"Tarea", "task"},
            new String[]{"Error", "bug"},
            new String[]{"Subtarea", "subtask"}
    );

    private final ProjectIssueTypeRepository typeRepository;
    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public ProjectIssueTypeService(
            ProjectIssueTypeRepository typeRepository,
            ProjectRepository projectRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.typeRepository = typeRepository;
        this.projectRepository = projectRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @Transactional
    public void createDefaults(Project project) {
        int position = 1;
        for (String[] item : DEFAULTS) {
            ProjectIssueType type = new ProjectIssueType();
            type.setProject(project);
            type.setName(item[0]);
            type.setBaseType(IssueType.valueOf(item[1]));
            type.setPosition(position++);
            type.setCreatedAt(Instant.now());
            typeRepository.save(type);
        }
    }

    @Transactional
    public BootstrapDto create(AuthPrincipal principal, UUID projectId, ProjectDtos.IssueTypeRequest request) {
        Project project = requireManager(principal, projectId);
        String name = validateName(request.name());
        if (typeRepository.existsByProjectIdAndNameIgnoreCase(projectId, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un tipo con ese nombre.");
        }
        int position = typeRepository.findAllByProjectIdOrderByPositionAsc(projectId).stream()
                .mapToInt(ProjectIssueType::getPosition)
                .max().orElse(0) + 1;
        ProjectIssueType type = new ProjectIssueType();
        type.setProject(project);
        type.setName(name);
        type.setBaseType(validateBase(request.baseType()));
        type.setPosition(position);
        type.setCreatedAt(Instant.now());
        typeRepository.save(type);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto update(
            AuthPrincipal principal,
            UUID projectId,
            UUID typeId,
            ProjectDtos.IssueTypeRequest request
    ) {
        requireManager(principal, projectId);
        ProjectIssueType type = typeRepository.findByIdAndProjectId(typeId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El tipo no existe."));
        String name = validateName(request.name());
        boolean duplicate = typeRepository.findAllByProjectIdOrderByPositionAsc(projectId).stream()
                .anyMatch(item -> !item.getId().equals(typeId) && item.getName().equalsIgnoreCase(name));
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un tipo con ese nombre.");
        }
        type.setName(name);
        type.setBaseType(validateBase(request.baseType()));
        typeRepository.save(type);
        return snapshot(principal);
    }

    @Transactional
    public BootstrapDto delete(AuthPrincipal principal, UUID projectId, UUID typeId) {
        requireManager(principal, projectId);
        ProjectIssueType type = typeRepository.findByIdAndProjectId(typeId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El tipo no existe."));
        if (typeRepository.findAllByProjectIdOrderByPositionAsc(projectId).size() <= 1) {
            throw new ApiException(HttpStatus.CONFLICT, "El proyecto necesita al menos un tipo.");
        }
        typeRepository.delete(type);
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

    private String validateName(String value) {
        if (value == null || value.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un nombre para el tipo.");
        }
        String name = value.trim();
        if (name.length() > 40) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El nombre es demasiado largo.");
        }
        return name;
    }

    private IssueType validateBase(IssueType type) {
        if (type == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Elige un tipo base.");
        }
        return type;
    }
}
