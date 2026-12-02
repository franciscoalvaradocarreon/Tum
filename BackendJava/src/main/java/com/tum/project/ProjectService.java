package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@org.springframework.stereotype.Service
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccess;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;
    private final ProjectStatusService projectStatusService;
    private final ProjectIssueTypeService issueTypeService;

    public ProjectService(
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccess,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService,
            ProjectStatusService projectStatusService,
            ProjectIssueTypeService issueTypeService
    ) {
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.userRepository = userRepository;
        this.projectAccess = projectAccess;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
        this.projectStatusService = projectStatusService;
        this.issueTypeService = issueTypeService;
    }

    @Transactional
    public BootstrapDto create(AuthPrincipal principal, ProjectDtos.CreateProjectRequest request) {
        String key = request.key().trim().toUpperCase(Locale.ROOT);
        if (projectRepository.findByWorkspaceIdAndKeyIgnoreCase(principal.workspaceId(), key).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya existe un proyecto con esa clave.");
        }

        User creator = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "La sesión ya no es válida."));
        User lead = request.leadId() == null ? creator : requireWorkspaceMember(principal, request.leadId());

        Project project = new Project();
        project.setWorkspace(workspaceRepository.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "El espacio no existe.")));
        project.setKey(key);
        project.setName(request.name().trim());
        project.setDescription(request.description() == null ? "" : request.description().trim());
        project.setLead(lead);
        project.setIssueCounter(0);
        project.setBoardType(request.boardType() == null ? BoardType.scrum : request.boardType());
        project.setPrivateProject(Boolean.TRUE.equals(request.privateProject()));
        project.setCreatedAt(Instant.now());
        projectRepository.save(project);
        projectStatusService.createDefaults(project);
        issueTypeService.createDefaults(project);

        addManager(project, creator);
        if (!creator.getId().equals(lead.getId())) {
            addManager(project, lead);
        }

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto update(AuthPrincipal principal, UUID projectId, ProjectDtos.UpdateProjectRequest request) {
        Project project = requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        User lead = request.leadId() == null ? null : requireProjectMember(projectId, principal, request.leadId());
        project.setName(request.name().trim());
        project.setDescription(request.description() == null ? "" : request.description().trim());
        project.setLead(lead);
        if (request.boardType() != null) {
            project.setBoardType(request.boardType());
        }
        if (request.privateProject() != null) {
            project.setPrivateProject(request.privateProject());
        }
        projectRepository.save(project);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto archive(AuthPrincipal principal, UUID projectId) {
        Project project = requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        if (project.getArchivedAt() == null
                && projectRepository.countByWorkspaceIdAndArchivedAtIsNull(principal.workspaceId()) <= 1) {
            throw new ApiException(HttpStatus.CONFLICT, "Necesitas al menos un proyecto activo.");
        }

        project.setArchivedAt(Instant.now());
        projectRepository.save(project);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @Transactional
    public BootstrapDto unarchive(AuthPrincipal principal, UUID projectId) {
        Project project = requireProject(principal, projectId);
        projectAccess.requireManager(projectId, principal.userId());

        project.setArchivedAt(null);
        projectRepository.save(project);

        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    private Project requireProject(AuthPrincipal principal, UUID projectId) {
        return projectRepository.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
    }

    private User requireWorkspaceMember(AuthPrincipal principal, UUID userId) {
        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(principal.workspaceId(), userId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Esa persona no pertenece al espacio de trabajo.");
        }
        return userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La persona no existe."));
    }

    private User requireProjectMember(UUID projectId, AuthPrincipal principal, UUID userId) {
        User user = requireWorkspaceMember(principal, userId);
        if (!projectAccess.isMember(projectId, userId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El responsable debe pertenecer al proyecto.");
        }
        return user;
    }

    private void addManager(Project project, User user) {
        if (projectMemberRepository.existsByProjectIdAndUserId(project.getId(), user.getId())) return;
        ProjectMember member = new ProjectMember();
        member.setProject(project);
        member.setUser(user);
        member.setRole(ProjectRole.manager);
        member.setCreatedAt(Instant.now());
        projectMemberRepository.save(member);
    }
}
