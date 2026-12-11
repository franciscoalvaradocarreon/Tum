package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.issue.IssueRepository;
import com.tum.issue.Status;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ProjectStatusService {

    private static final List<String[]> DEFAULTS = List.of(
            new String[]{"Por hacer", "todo"},
            new String[]{"En curso", "progress"},
            new String[]{"En revisión", "review"},
            new String[]{"Listo", "done"},
            new String[]{"Implementada", "implemented"}
    );

    private final ProjectStatusRepository statusRepository;
    private final ProjectRepository projectRepository;
    private final IssueRepository issueRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public ProjectStatusService(
            ProjectStatusRepository statusRepository,
            ProjectRepository projectRepository,
            IssueRepository issueRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.statusRepository = statusRepository;
        this.projectRepository = projectRepository;
        this.issueRepository = issueRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @Transactional
    public void createDefaults(Project project) {
        int position = 1;
        for (String[] item : DEFAULTS) {
            ProjectStatus status = new ProjectStatus();
            status.setProject(project);
            status.setName(item[0]);
            status.setLegacyStatus(Status.valueOf(item[1]));
            status.setPosition(position++);
            status.setCreatedAt(Instant.now());
            statusRepository.save(status);
        }
    }

    public List<ProjectStatus> statuses(UUID projectId) {
        return statusRepository.findAllByProjectIdOrderByPositionAsc(projectId);
    }

    @Transactional
    public BootstrapDto create(AuthPrincipal principal, UUID projectId, ProjectDtos.StatusRequest request) {
        Project project = requireManager(principal, projectId);
        String name = validateName(request.name());
        if (statusRepository.existsByProjectIdAndNameIgnoreCase(projectId, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe una columna con ese nombre.");
        }
        Status legacy = validateLegacy(request.legacyStatus());

        int nextPosition = statuses(projectId).stream()
                .mapToInt(ProjectStatus::getPosition)
                .max()
                .orElse(0) + 1;

        ProjectStatus status = new ProjectStatus();
        status.setProject(project);
        status.setName(name);
        status.setLegacyStatus(legacy);
        status.setPosition(nextPosition);
        status.setWipLimit(validateWip(request.wipLimit()));
        status.setCreatedAt(Instant.now());
        statusRepository.save(status);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto update(
            AuthPrincipal principal,
            UUID projectId,
            UUID statusId,
            ProjectDtos.StatusRequest request
    ) {
        requireManager(principal, projectId);
        ProjectStatus status = statusRepository.findByIdAndProjectId(statusId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La columna no existe."));

        String name = validateName(request.name());
        boolean duplicate = statuses(projectId).stream()
                .anyMatch(item -> !item.getId().equals(statusId)
                        && item.getName().equalsIgnoreCase(name));
        if (duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe una columna con ese nombre.");
        }

        status.setName(name);
        status.setLegacyStatus(validateLegacy(request.legacyStatus()));
        status.setWipLimit(validateWip(request.wipLimit()));
        statusRepository.save(status);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto reorder(AuthPrincipal principal, UUID projectId, ProjectDtos.StatusOrderRequest request) {
        requireManager(principal, projectId);
        List<ProjectStatus> current = statuses(projectId);
        Set<UUID> currentIds = new HashSet<>(current.stream().map(ProjectStatus::getId).toList());
        if (request.ids() == null
                || request.ids().size() != current.size()
                || !currentIds.equals(new HashSet<>(request.ids()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El orden de columnas no es válido.");
        }

        int position = 1;
        for (UUID id : request.ids()) {
            ProjectStatus status = current.stream()
                    .filter(item -> item.getId().equals(id))
                    .findFirst()
                    .orElseThrow();
            status.setPosition(position++);
        }

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto delete(AuthPrincipal principal, UUID projectId, UUID statusId) {
        requireManager(principal, projectId);
        ProjectStatus status = statusRepository.findByIdAndProjectId(statusId, projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La columna no existe."));

        if (issueRepository.countByProjectIdAndColumnId(projectId, statusId) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "Mueve las tareas de esta columna antes de eliminarla.");
        }
        List<ProjectStatus> current = statuses(projectId);
        if (current.size() <= 1) {
            throw new ApiException(HttpStatus.CONFLICT, "El tablero necesita al menos una columna.");
        }

        statusRepository.delete(status);
        List<ProjectStatus> remaining = new ArrayList<>(current.stream()
                .filter(item -> !item.getId().equals(statusId))
                .toList());
        int position = 1;
        for (ProjectStatus item : remaining) {
            item.setPosition(position++);
        }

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
            throw new ApiException(HttpStatus.BAD_REQUEST, "Escribe un nombre para la columna.");
        }
        String name = value.trim();
        if (name.length() > 40) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El nombre es demasiado largo.");
        }
        return name;
    }

    private Status validateLegacy(Status legacy) {
        if (legacy == null || legacy == Status.backlog) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Elige un estado válido para la columna.");
        }
        return legacy;
    }

    private Integer validateWip(Integer wip) {
        if (wip == null) return null;
        if (wip < 1 || wip > 99) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El límite WIP debe estar entre 1 y 99.");
        }
        return wip;
    }
}
