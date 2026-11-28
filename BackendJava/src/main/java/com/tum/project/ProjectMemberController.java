package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/members")
public class ProjectMemberController {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public ProjectMemberController(
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.userRepository = userRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @PostMapping
    @Transactional
    public BootstrapDto add(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectMemberRequest request
    ) {
        Project project = requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(principal.workspaceId(), request.userId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Esa persona no pertenece al espacio de trabajo.");
        }
        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no existe."));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, request.userId())
                .orElseGet(() -> {
                    ProjectMember created = new ProjectMember();
                    created.setProject(project);
                    created.setUser(user);
                    created.setCreatedAt(Instant.now());
                    return created;
                });

        member.setRole(request.role() == null ? ProjectRole.member : request.role());
        projectMemberRepository.save(member);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PatchMapping("/{userId}")
    @Transactional
    public BootstrapDto updateRole(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID userId,
            @Valid @RequestBody ProjectMemberRoleRequest request
    ) {
        requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Esa persona no pertenece al proyecto."));

        if (member.getRole() == ProjectRole.manager && request.role() != ProjectRole.manager) {
            ensureAnotherManager(projectId, userId);
        }

        member.setRole(request.role());
        projectMemberRepository.save(member);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @DeleteMapping("/{userId}")
    @Transactional
    public BootstrapDto remove(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID userId
    ) {
        requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Esa persona no pertenece al proyecto."));

        if (member.getRole() == ProjectRole.manager) {
            ensureAnotherManager(projectId, userId);
        }

        projectMemberRepository.delete(member);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    private Project requireProject(AuthPrincipal principal, UUID projectId) {
        return projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
    }

    private void ensureAnotherManager(UUID projectId, UUID excludedUserId) {
        long managers = projectMemberRepository.findAllByProjectId(projectId).stream()
                .filter(member -> member.getRole() == ProjectRole.manager)
                .filter(member -> !member.getUser().getId().equals(excludedUserId))
                .count();
        if (managers == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "El proyecto debe conservar al menos un manager.");
        }
    }

    public record ProjectMemberRequest(
            @NotNull(message = "Elige una persona.") UUID userId,
            ProjectRole role
    ) {
    }

    public record ProjectMemberRoleRequest(@NotNull(message = "Elige un rol.") ProjectRole role) {
    }
}
