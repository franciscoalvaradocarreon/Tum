package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ProjectTransitionService {

    private final ProjectRepository projectRepository;
    private final ProjectAccessService projectAccess;
    private final ProjectStatusRepository statusRepository;
    private final ProjectStatusTransitionRepository transitionRepository;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public ProjectTransitionService(
            ProjectRepository projectRepository,
            ProjectAccessService projectAccess,
            ProjectStatusRepository statusRepository,
            ProjectStatusTransitionRepository transitionRepository,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.projectRepository = projectRepository;
        this.projectAccess = projectAccess;
        this.statusRepository = statusRepository;
        this.transitionRepository = transitionRepository;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @Transactional
    public BootstrapDto replace(
            AuthPrincipal principal,
            UUID projectId,
            ProjectDtos.TransitionRequest request
    ) {
        Project project = projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireManager(projectId, principal.userId());

        Map<UUID, ProjectStatus> statuses = statusRepository.findAllByProjectIdOrderByPositionAsc(projectId)
                .stream()
                .collect(Collectors.toMap(ProjectStatus::getId, Function.identity()));

        transitionRepository.deleteAllByProjectId(projectId);
        if (request.transitions() != null) {
            var unique = new HashSet<String>();
            for (ProjectDtos.TransitionPair pair : request.transitions()) {
                ProjectStatus from = statuses.get(pair.fromStatusId());
                ProjectStatus to = statuses.get(pair.toStatusId());
                if (from == null || to == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Una columna no pertenece al proyecto.");
                }
                if (from.getId().equals(to.getId())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Una columna no puede transicionar a sí misma.");
                }
                if (!unique.add(from.getId() + ":" + to.getId())) continue;

                ProjectStatusTransition transition = new ProjectStatusTransition();
                transition.setProject(project);
                transition.setFromStatus(from);
                transition.setToStatus(to);
                transitionRepository.save(transition);
            }
        }

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }
}
