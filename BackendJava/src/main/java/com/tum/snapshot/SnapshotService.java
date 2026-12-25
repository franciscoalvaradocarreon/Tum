package com.tum.snapshot;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.common.Text;
import com.tum.crm.CrmAccessService;
import com.tum.issue.Comment;
import com.tum.issue.Issue;
import com.tum.issue.IssueHistory;
import com.tum.issue.IssueHistoryRepository;
import com.tum.issue.IssueLink;
import com.tum.issue.IssueLinkRepository;
import com.tum.issue.IssueRepository;
import com.tum.issue.IssueWatcherRepository;
import com.tum.issue.Label;
import com.tum.notification.Notification;
import com.tum.notification.NotificationRepository;
import com.tum.project.Project;
import com.tum.project.ProjectComponent;
import com.tum.project.ProjectComponentRepository;
import com.tum.project.ProjectIssueType;
import com.tum.project.ProjectIssueTypeRepository;
import com.tum.project.ProjectMember;
import com.tum.project.ProjectMemberRepository;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectStatus;
import com.tum.project.ProjectStatusRepository;
import com.tum.project.ProjectStatusTransition;
import com.tum.project.ProjectStatusTransitionRepository;
import com.tum.project.ProjectVersion;
import com.tum.project.ProjectVersionRepository;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.Dtos.CommentDto;
import com.tum.snapshot.Dtos.IssueDto;
import com.tum.snapshot.Dtos.IssueHistoryDto;
import com.tum.snapshot.Dtos.IssueLinkDto;
import com.tum.snapshot.Dtos.MemberDto;
import com.tum.snapshot.Dtos.NotificationDto;
import com.tum.snapshot.Dtos.ProjectComponentDto;
import com.tum.snapshot.Dtos.ProjectDto;
import com.tum.snapshot.Dtos.ProjectIssueTypeDto;
import com.tum.snapshot.Dtos.ProjectMemberDto;
import com.tum.snapshot.Dtos.ProjectStatusDto;
import com.tum.snapshot.Dtos.ProjectVersionDto;
import com.tum.snapshot.Dtos.SessionUserDto;
import com.tum.snapshot.Dtos.SprintDto;
import com.tum.snapshot.Dtos.StatusTransitionDto;
import com.tum.snapshot.Dtos.WorkspaceDto;
import com.tum.sprint.Sprint;
import com.tum.sprint.SprintRepository;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.Workspace;
import com.tum.workspace.CrmRole;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class SnapshotService {

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final ProjectStatusRepository projectStatusRepository;
    private final ProjectVersionRepository projectVersionRepository;
    private final ProjectComponentRepository projectComponentRepository;
    private final ProjectStatusTransitionRepository transitionRepository;
    private final ProjectIssueTypeRepository issueTypeRepository;
    private final SprintRepository sprintRepository;
    private final IssueRepository issueRepository;
    private final IssueLinkRepository issueLinkRepository;
    private final IssueHistoryRepository issueHistoryRepository;
    private final IssueWatcherRepository issueWatcherRepository;
    private final NotificationRepository notificationRepository;

    public SnapshotService(
            UserRepository userRepository,
            WorkspaceRepository workspaceRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            ProjectRepository projectRepository,
            ProjectMemberRepository projectMemberRepository,
            ProjectStatusRepository projectStatusRepository,
            ProjectVersionRepository projectVersionRepository,
            ProjectComponentRepository projectComponentRepository,
            ProjectStatusTransitionRepository transitionRepository,
            ProjectIssueTypeRepository issueTypeRepository,
            SprintRepository sprintRepository,
            IssueRepository issueRepository,
            IssueLinkRepository issueLinkRepository,
            IssueHistoryRepository issueHistoryRepository,
            IssueWatcherRepository issueWatcherRepository,
            NotificationRepository notificationRepository
    ) {
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.projectRepository = projectRepository;
        this.projectMemberRepository = projectMemberRepository;
        this.projectStatusRepository = projectStatusRepository;
        this.projectVersionRepository = projectVersionRepository;
        this.projectComponentRepository = projectComponentRepository;
        this.transitionRepository = transitionRepository;
        this.issueTypeRepository = issueTypeRepository;
        this.sprintRepository = sprintRepository;
        this.issueRepository = issueRepository;
        this.issueLinkRepository = issueLinkRepository;
        this.issueHistoryRepository = issueHistoryRepository;
        this.issueWatcherRepository = issueWatcherRepository;
        this.notificationRepository = notificationRepository;
    }

    @Transactional(readOnly = true)
    public BootstrapDto bootstrap(AuthPrincipal principal) {
        User currentUser = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu sesión ya no es válida."));
        Workspace workspace = workspaceRepository.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "El espacio de trabajo no existe."));

        List<MemberDto> members = workspaceMemberRepository.findAllByWorkspaceId(workspace.getId()).stream()
                .sorted(Comparator.comparing((WorkspaceMember member) -> member.getUser().getName(), String.CASE_INSENSITIVE_ORDER).thenComparing(member -> member.getUser().getEmail(), String.CASE_INSENSITIVE_ORDER))
                .map(member -> member(member.getUser(), member.isSupportAgent()))
                .toList();

        List<Project> visible = projectRepository
                .findAllByWorkspaceIdOrderByNameAsc(workspace.getId()).stream()
                .filter(project -> !project.isPrivateProject()
                        || projectMemberRepository.existsByProjectIdAndUserId(project.getId(), principal.userId()))
                .toList();
        java.util.Set<UUID> projectIds = visible.stream().map(Project::getId).collect(java.util.stream.Collectors.toSet());

        List<ProjectDto> projects = visible.stream()
                .map(project -> project(project, principal.userId()))
                .toList();

        List<SprintDto> sprints = sprintRepository.findAllInWorkspace(workspace.getId()).stream()
                .filter(sprint -> projectIds.contains(sprint.getProject().getId()))
                .map(this::sprint)
                .toList();

        List<IssueDto> issues = issueRepository.findAllInWorkspace(workspace.getId()).stream()
                .filter(issue -> projectIds.contains(issue.getProject().getId()))
                .map(issue -> issue(issue, principal.userId()))
                .toList();
        java.util.Set<UUID> issueIds = issues.stream().map(IssueDto::id).collect(java.util.stream.Collectors.toSet());

        List<IssueLinkDto> links = issueLinkRepository.findAllInWorkspace(workspace.getId()).stream()
                .filter(link -> issueIds.contains(link.getSource().getId())
                        && issueIds.contains(link.getTarget().getId()))
                .map(this::link)
                .toList();

        List<IssueHistoryDto> history = issueHistoryRepository.findAllInWorkspace(workspace.getId()).stream()
                .filter(entry -> issueIds.contains(entry.getIssue().getId()))
                .limit(500)
                .map(this::history)
                .toList();

        List<NotificationDto> notifications = notificationRepository
                .findTop50ByUserIdOrderByCreatedAtDesc(principal.userId()).stream()
                .filter(item -> item.getIssue() == null || issueIds.contains(item.getIssue().getId()))
                .map(this::notification)
                .toList();

        WorkspaceMember currentMember = workspaceMemberRepository
                .findByWorkspaceIdAndUserId(workspace.getId(), currentUser.getId()).orElse(null);
        CrmRole effectiveCrmRole = currentMember == null ? CrmRole.ninguno : CrmAccessService.effectiveRole(currentMember);

        return new BootstrapDto(
                new SessionUserDto(
                        currentUser.getId(),
                        currentUser.getName(),
                        currentUser.getEmail(),
                        Text.initials(currentUser.getName()),
                        currentUser.getJobRole(),
                        currentUser.getTone(),
                        currentUser.isMfaEnabled(),
                        workspace.isCrmEnabled(),
                        effectiveCrmRole.name()
                ),
                new WorkspaceDto(workspace.getId(), workspace.getName(),
                        currentMember == null ? "member" : currentMember.getRole().name()),
                workspaceMemberRepository.findAllByUserId(currentUser.getId()).stream()
                        .map(member -> new WorkspaceDto(member.getWorkspace().getId(), member.getWorkspace().getName(), member.getRole().name()))
                        .toList(),
                members,
                projects,
                sprints,
                issues,
                links,
                history,
                notifications
        );
    }

    public MemberDto member(User user) {
        return member(user, false);
    }

    public MemberDto member(User user, boolean supportAgent) {
        return new MemberDto(
                user.getId(),
                user.getName(),
                Text.initials(user.getName()),
                user.getJobRole(),
                user.getTone(),
                user.getEmail(),
                supportAgent
        );
    }

    private ProjectDto project(Project project, UUID currentUserId) {
        List<ProjectMember> members = projectMemberRepository.findAllByProjectId(project.getId());
        String currentRole = members.stream()
                .filter(member -> member.getUser().getId().equals(currentUserId))
                .map(member -> member.getRole().name())
                .findFirst()
                .orElse(null);

        List<ProjectMemberDto> memberDtos = members.stream()
                .sorted((left, right) -> {
                    int role = left.getRole().compareTo(right.getRole());
                    if (role != 0) return role;
                    return left.getUser().getName().compareToIgnoreCase(right.getUser().getName());
                })
                .map(member -> new ProjectMemberDto(member.getUser().getId(), member.getRole().name()))
                .toList();

        List<ProjectStatusDto> statusDtos = projectStatusRepository
                .findAllByProjectIdOrderByPositionAsc(project.getId()).stream()
                .map(this::projectStatus)
                .toList();

        List<ProjectVersionDto> versionDtos = projectVersionRepository
                .findAllByProjectIdOrderByPositionAsc(project.getId()).stream()
                .map(this::projectVersion)
                .toList();

        List<ProjectComponentDto> componentDtos = projectComponentRepository
                .findAllByProjectIdOrderByNameAsc(project.getId()).stream()
                .map(this::projectComponent)
                .toList();

        List<StatusTransitionDto> transitionDtos = transitionRepository.findAllByProjectId(project.getId()).stream()
                .map(this::transition)
                .toList();

        List<ProjectIssueTypeDto> typeDtos = issueTypeRepository
                .findAllByProjectIdOrderByPositionAsc(project.getId()).stream()
                .map(this::issueType)
                .toList();

        return new ProjectDto(
                project.getId(),
                project.getKey(),
                project.getName(),
                project.getDescription(),
                project.getLead() == null ? null : project.getLead().getId(),
                currentRole,
                project.getArchivedAt() != null,
                project.getBoardType().name(),
                project.isPrivateProject(),
                memberDtos,
                statusDtos,
                versionDtos,
                componentDtos,
                transitionDtos,
                typeDtos
        );
    }

    private ProjectIssueTypeDto issueType(ProjectIssueType type) {
        return new ProjectIssueTypeDto(
                type.getId(),
                type.getName(),
                type.getBaseType().name(),
                type.getPosition()
        );
    }

    private StatusTransitionDto transition(ProjectStatusTransition transition) {
        return new StatusTransitionDto(
                transition.getFromStatus().getId(),
                transition.getToStatus().getId()
        );
    }

    private ProjectVersionDto projectVersion(ProjectVersion version) {
        return new ProjectVersionDto(
                version.getId(),
                version.getName(),
                version.getDescription(),
                version.getStartDate(),
                version.getReleaseDate(),
                version.isReleased(),
                version.getPosition()
        );
    }

    private ProjectComponentDto projectComponent(ProjectComponent component) {
        return new ProjectComponentDto(
                component.getId(),
                component.getName(),
                component.getDescription()
        );
    }

    private ProjectStatusDto projectStatus(ProjectStatus status) {
        return new ProjectStatusDto(
                status.getId(),
                status.getName(),
                status.getLegacyStatus().name(),
                status.getPosition(),
                status.getWipLimit()
        );
    }

    private SprintDto sprint(Sprint sprint) {
        return new SprintDto(
                sprint.getId(),
                sprint.getProject().getId(),
                sprint.getName(),
                sprint.getTheme(),
                sprint.getStartDate(),
                sprint.getEndDate(),
                sprint.getState().name(),
                sprint.getCommitted(),
                sprint.getClosedAt()
        );
    }

    private IssueDto issue(Issue issue, UUID currentUserId) {
        List<String> labels = issue.getLabels().stream()
                .map(Label::getName)
                .sorted(String.CASE_INSENSITIVE_ORDER)
                .toList();

        List<CommentDto> comments = issue.getComments().stream()
                .map(this::comment)
                .toList();

        return new IssueDto(
                issue.getId(),
                issue.getKey(),
                issue.getProject().getId(),
                issue.getSprint() == null ? null : issue.getSprint().getId(),
                issue.getEpic() == null ? null : issue.getEpic().getId(),
                issue.getParent() == null ? null : issue.getParent().getId(),
                issue.getColumn() == null ? null : issue.getColumn().getId(),
                issue.getVersion() == null ? null : issue.getVersion().getId(),
                issue.getComponent() == null ? null : issue.getComponent().getId(),
                issue.getIssueType() == null ? null : issue.getIssueType().getId(),
                issueWatcherRepository.existsByIdIssueIdAndIdUserId(issue.getId(), currentUserId),
                issue.getTitle(),
                issue.getDescription(),
                issue.getType().name(),
                issue.getStatus().name(),
                issue.getPriority().name(),
                issue.getAssignee() == null ? null : issue.getAssignee().getId(),
                issue.getReporter().getId(),
                issue.getPoints(),
                issue.getRankPosition(),
                labels,
                issue.getCreatedAt(),
                issue.getUpdatedAt(),
                issue.getResolvedAt(),
                issue.getRecurrence().name(),
                comments,
                issue.getStartDate(),
                issue.getDueDate(),
                issue.getBaselineStartDate(),
                issue.getBaselineDueDate()
        );
    }

    private CommentDto comment(Comment comment) {
        return new CommentDto(
                comment.getId(),
                comment.getAuthor().getId(),
                comment.getBody(),
                comment.getCreatedAt(),
                comment.getEditedAt()
        );
    }

    private IssueLinkDto link(IssueLink link) {
        return new IssueLinkDto(
                link.getId(),
                link.getSource().getId(),
                link.getTarget().getId(),
                link.getType().name()
        );
    }

    private IssueHistoryDto history(IssueHistory history) {
        return new IssueHistoryDto(
                history.getId(),
                history.getIssue().getId(),
                history.getIssue().getKey(),
                history.getActor() == null ? null : history.getActor().getId(),
                history.getField(),
                history.getOldValue(),
                history.getNewValue(),
                history.getCreatedAt()
        );
    }

    private NotificationDto notification(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getIssue() == null ? null : notification.getIssue().getId(),
                notification.getIssue() == null ? null : notification.getIssue().getKey(),
                notification.getActor() == null ? null : notification.getActor().getId(),
                notification.getType(),
                notification.getMessage(),
                notification.getCreatedAt(),
                notification.getReadAt(),
                notification.getArchivedAt()
        );
    }
}
