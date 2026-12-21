package com.tum.issue;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.common.Text;
import com.tum.notification.NotificationService;
import com.tum.attachment.AttachmentService;
import com.tum.project.BoardType;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectComponent;
import com.tum.project.ProjectComponentRepository;
import com.tum.project.ProjectIssueType;
import com.tum.project.ProjectIssueTypeRepository;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectStatus;
import com.tum.project.ProjectStatusRepository;
import com.tum.project.ProjectRole;
import com.tum.project.ProjectStatusTransitionRepository;
import com.tum.project.ProjectVersion;
import com.tum.project.ProjectVersionRepository;
import com.tum.sprint.Sprint;
import com.tum.sprint.SprintRepository;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class IssueService {

    private final IssueRepository issueRepository;
    private final IssueHistoryRepository historyRepository;
    private final IssueMovementRepository movementRepository;
    private final ProjectRepository projectRepository;
    private final SprintRepository sprintRepository;
    private final UserRepository userRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final LabelRepository labelRepository;
    private final CommentRepository commentRepository;
    private final ProjectAccessService projectAccess;
    private final ProjectStatusRepository projectStatusRepository;
    private final ProjectStatusTransitionRepository transitionRepository;
    private final ProjectVersionRepository projectVersionRepository;
    private final ProjectComponentRepository projectComponentRepository;
    private final ProjectIssueTypeRepository projectIssueTypeRepository;
    private final NotificationService notificationService;
    private final AttachmentService attachmentService;

    public IssueService(
            IssueRepository issueRepository,
            IssueHistoryRepository historyRepository,
            IssueMovementRepository movementRepository,
            ProjectRepository projectRepository,
            SprintRepository sprintRepository,
            UserRepository userRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            LabelRepository labelRepository,
            CommentRepository commentRepository,
            ProjectAccessService projectAccess,
            ProjectStatusRepository projectStatusRepository,
            ProjectStatusTransitionRepository transitionRepository,
            ProjectVersionRepository projectVersionRepository,
            ProjectComponentRepository projectComponentRepository,
            ProjectIssueTypeRepository projectIssueTypeRepository,
            NotificationService notificationService,
            AttachmentService attachmentService
    ) {
        this.issueRepository = issueRepository;
        this.historyRepository = historyRepository;
        this.movementRepository = movementRepository;
        this.projectRepository = projectRepository;
        this.sprintRepository = sprintRepository;
        this.userRepository = userRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.labelRepository = labelRepository;
        this.commentRepository = commentRepository;
        this.projectAccess = projectAccess;
        this.projectStatusRepository = projectStatusRepository;
        this.transitionRepository = transitionRepository;
        this.projectVersionRepository = projectVersionRepository;
        this.projectComponentRepository = projectComponentRepository;
        this.projectIssueTypeRepository = projectIssueTypeRepository;
        this.notificationService = notificationService;
        this.attachmentService = attachmentService;
    }

    @Transactional
    public String create(AuthPrincipal principal, IssueDtos.CreateIssueRequest request) {
        Project project = projectRepository.findForUpdate(request.projectId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        requireWorkspace(project, principal);
        projectAccess.requireEditor(project.getId(), principal.userId());

        User reporter = currentUser(principal);
        User assignee = resolveAssignee(principal, project.getId(), request.assigneeId());
        ProjectIssueType customType = resolveIssueType(project, request.issueTypeId());
        IssueType effectiveType = customType == null ? request.type() : customType.getBaseType();
        Hierarchy hierarchy = resolveHierarchy(
                principal,
                project,
                effectiveType,
                request.epicId(),
                request.parentId(),
                null
        );

        Sprint sprint = resolveSprint(project, request.sprintId());
        if (hierarchy.parent() != null) {
            sprint = hierarchy.parent().getSprint();
        }
        if (hierarchy.type() == IssueType.epic) {
            sprint = null;
        }

        ProjectStatus column = resolveColumn(project, request.columnId(), request.status(), null);
        Status status = effectiveStatus(project, column, sprint, hierarchy.type());
        validateWip(project, sprint, column, null);

        int number = project.getIssueCounter() + 1;
        project.setIssueCounter(number);

        Instant now = Instant.now();
        Issue issue = new Issue();
        issue.setProject(project);
        issue.setSprint(sprint);
        issue.setEpic(hierarchy.epic());
        issue.setParent(hierarchy.parent());
        issue.setColumn(column);
        issue.setVersion(resolveVersion(project, request.versionId()));
        issue.setComponent(resolveComponent(project, request.componentId()));
        issue.setNumber(number);
        issue.setKey(project.getKey() + "-" + number);
        issue.setTitle(request.title().trim());
        issue.setDescription(request.description() == null ? "" : request.description().trim());
        issue.setType(hierarchy.type());
        issue.setIssueType(customType);
        issue.setPriority(request.priority());
        issue.setAssignee(assignee);
        issue.setReporter(reporter);
        issue.setPoints(hierarchy.type() == IssueType.epic ? 0 : request.points() == null ? 1 : request.points());
        issue.setRankPosition(issueRepository.maxRank(project.getId()) + 1024);
        issue.setCreatedAt(now);
        issue.setUpdatedAt(now);
        issue.setLabels(resolveLabels(project.getWorkspace(), request.labels()));
        applyPlanDates(issue, request.startDate(), request.dueDate());
        applyStatus(issue, status, now);

        issueRepository.save(issue);
        notificationService.initializeWatchers(issue, reporter, assignee);
        if (assignee != null) {
            notificationService.notifyAssignment(reporter, issue, assignee);
        }
        record(issue, reporter, "created", null, issue.getKey() + " · " + issue.getTitle(), now);
        return issue.getKey();
    }

    @Transactional
    public void update(AuthPrincipal principal, UUID issueId, IssueDtos.UpdateIssueRequest request) {
        Issue issue = requireIssue(principal, issueId);
        Project project = issue.getProject();
        projectAccess.requireEditor(project.getId(), principal.userId());

        if (issue.getType() == IssueType.epic
                && request.type() != IssueType.epic
                && !issueRepository.findAllByEpicId(issue.getId()).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Una épica con historias no puede dejar de ser épica.");
        }

        Hierarchy hierarchy = resolveHierarchy(
                principal,
                project,
                request.type(),
                request.epicId(),
                request.parentId(),
                issue
        );
        ProjectIssueType customType = resolveIssueType(project, request.issueTypeId());
        if (customType != null && customType.getBaseType() != request.type()) {
            hierarchy = resolveHierarchy(
                    principal,
                    project,
                    customType.getBaseType(),
                    request.epicId(),
                    request.parentId(),
                    issue
            );
        }
        Sprint sprint = resolveSprint(project, request.sprintId());
        if (hierarchy.parent() != null) {
            sprint = hierarchy.parent().getSprint();
        }
        if (hierarchy.type() == IssueType.epic) {
            sprint = null;
        }

        User actor = currentUser(principal);
        User assignee = resolveAssignee(principal, project.getId(), request.assigneeId());
        User oldAssignee = issue.getAssignee();
        ProjectStatus oldColumn = issue.getColumn();
        Sprint oldSprint = issue.getSprint();
        ProjectStatus column = resolveColumn(project, request.columnId(), request.status(), issue);
        ProjectVersion version = resolveVersion(project, request.versionId());
        ProjectComponent component = resolveComponent(project, request.componentId());
        Status oldStatus = issue.getStatus();
        Status status = effectiveStatus(project, column, sprint, hierarchy.type());
        validateWip(project, sprint, column, issue);
        validateTransition(project, oldColumn, column);
        Instant now = Instant.now();

        recordIfChanged(issue, actor, "title", issue.getTitle(), request.title().trim(), now);
        recordIfChanged(issue, actor, "description", issue.getDescription(), request.description() == null
                ? ""
                : request.description().trim(), now);
        recordIfChanged(issue, actor, "type", issue.getType().name(), hierarchy.type().name(), now);
        recordIfChanged(issue, actor, "priority", issue.getPriority().name(), request.priority().name(), now);
        recordIfChanged(issue, actor, "assignee", userName(issue.getAssignee()), userName(assignee), now);
        recordIfChanged(issue, actor, "epic", issueKey(issue.getEpic()), issueKey(hierarchy.epic()), now);
        recordIfChanged(issue, actor, "parent", issueKey(issue.getParent()), issueKey(hierarchy.parent()), now);
        recordIfChanged(issue, actor, "sprint", sprintName(issue.getSprint()), sprintName(sprint), now);
        recordIfChanged(issue, actor, "version", versionName(issue.getVersion()), versionName(version), now);
        recordIfChanged(issue, actor, "component", componentName(issue.getComponent()), componentName(component), now);

        List<String> oldLabels = issue.getLabels().stream().map(Label::getName).sorted().toList();
        Set<Label> labels = resolveLabels(project.getWorkspace(), request.labels());
        List<String> newLabels = labels.stream().map(Label::getName).sorted().toList();

        issue.setTitle(request.title().trim());
        issue.setDescription(request.description() == null ? "" : request.description().trim());
        issue.setType(hierarchy.type());
        issue.setIssueType(customType);
        issue.setPriority(request.priority());
        issue.setAssignee(assignee);
        issue.setEpic(hierarchy.epic());
        issue.setParent(hierarchy.parent());
        issue.setColumn(column);
        issue.setVersion(version);
        issue.setComponent(component);
        issue.setSprint(sprint);
        if (request.points() != null && hierarchy.type() != IssueType.epic) {
            recordIfChanged(issue, actor, "points", String.valueOf(issue.getPoints()), String.valueOf(request.points()), now);
            issue.setPoints(request.points());
        }
        issue.setLabels(labels);
        recordIfChanged(issue, actor, "startDate", dateText(issue.getStartDate()), dateText(request.startDate()), now);
        recordIfChanged(issue, actor, "dueDate", dateText(issue.getDueDate()), dateText(request.dueDate()), now);
        applyPlanDates(issue, request.startDate(), request.dueDate());
        issue.setUpdatedAt(now);
        recordIfChanged(issue, actor, "status", statusName(oldColumn, oldStatus), statusName(column, status), now);
        applyStatus(issue, status, now);
        recordIfChanged(issue, actor, "labels", String.join(", ", oldLabels), String.join(", ", newLabels), now);

        if (oldStatus != status) {
            notificationService.notifyWatchers(
                    actor, issue, "status",
                    actor.getName() + " movió " + issue.getKey() + " a " + statusName(column, status)
            );
        }
        if (oldAssignee == null || assignee == null || !oldAssignee.getId().equals(assignee.getId())) {
            notificationService.notifyAssignment(actor, issue, assignee);
        }
    }

    @Transactional
    public void move(AuthPrincipal principal, UUID issueId, IssueDtos.MoveIssueRequest request) {
        Issue issue = requireIssue(principal, issueId);
        Project project = issue.getProject();
        projectAccess.requireEditor(project.getId(), principal.userId());

        if (issue.getType() == IssueType.epic) {
            throw new ApiException(HttpStatus.CONFLICT, "Las épicas no se mueven al tablero.");
        }

        Sprint sprint = resolveSprint(project, request.sprintId());
        if (issue.getType() == IssueType.subtask) {
            sprint = issue.getParent() == null ? sprint : issue.getParent().getSprint();
        }

        ProjectStatus oldColumn = issue.getColumn();
        Sprint oldSprint = issue.getSprint();
        ProjectStatus column = resolveColumn(project, request.columnId(), request.status(), issue);
        Status oldStatus = issue.getStatus();
        Status status = effectiveStatus(project, column, sprint, issue.getType());
        if (sprint != null && status == Status.backlog) status = Status.todo;
        validateWip(project, sprint, column, issue);
        validateTransition(project, oldColumn, column);

        User actor = currentUser(principal);
        Instant now = Instant.now();
        recordIfChanged(issue, actor, "sprint", sprintName(issue.getSprint()), sprintName(sprint), now);
        recordIfChanged(issue, actor, "status", statusName(oldColumn, oldStatus), statusName(column, status), now);

        issue.setColumn(column);
        issue.setSprint(sprint);
        issue.setUpdatedAt(now);
        applyStatus(issue, status, now);
        recordMovement(issue, actor, oldSprint, sprint, oldColumn, column, oldStatus, status, now);

        if (oldStatus != status) {
            notificationService.notifyWatchers(
                    actor, issue, "status",
                    actor.getName() + " movió " + issue.getKey() + " a " + statusName(column, status)
            );
        }

        if (issue.getType() != IssueType.subtask) {
            for (Issue child : issueRepository.findAllByParentId(issue.getId())) {
                recordIfChanged(child, actor, "sprint", sprintName(child.getSprint()), sprintName(sprint), now);
                child.setSprint(sprint);
                child.setUpdatedAt(now);
            }
        }
    }

    @Transactional
    public void undoMove(AuthPrincipal principal, UUID issueId) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        IssueMovement movement = movementRepository.findAllByIssueIdOrderByCreatedAtDesc(issueId).stream()
                .filter(item -> !item.isSuperseded() && !item.isUndone())
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "No hay un movimiento reciente para deshacer."));
        applyMovement(issue, movement, true);
        movement.setUndone(true);
        movementRepository.save(movement);
        record(issue, currentUser(principal), "moveUndo", movement.getFromStatus(), movement.getToStatus(), java.time.Instant.now());
    }

    @Transactional
    public void redoMove(AuthPrincipal principal, UUID issueId) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        IssueMovement movement = movementRepository.findAllByIssueIdOrderByCreatedAtDesc(issueId).stream()
                .filter(item -> !item.isSuperseded() && item.isUndone())
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "No hay un movimiento para rehacer."));
        applyMovement(issue, movement, false);
        movement.setUndone(false);
        movementRepository.save(movement);
        record(issue, currentUser(principal), "moveRedo", movement.getFromStatus(), movement.getToStatus(), java.time.Instant.now());
    }

    private void applyMovement(Issue issue, IssueMovement movement, boolean undo) {
        UUID sprintId = undo ? movement.getFromSprintId() : movement.getToSprintId();
        UUID columnId = undo ? movement.getFromColumnId() : movement.getToColumnId();
        String status = undo ? movement.getFromStatus() : movement.getToStatus();
        issue.setSprint(sprintId == null ? null : sprintRepository.findInWorkspace(sprintId, issue.getProject().getWorkspace().getId()).orElse(null));
        issue.setColumn(columnId == null ? null : projectStatusRepository.findByIdAndProjectId(columnId, issue.getProject().getId()).orElse(null));
        issue.setStatus(Status.valueOf(status));
        issue.setUpdatedAt(java.time.Instant.now());
        if (issue.getStatus().isCompleted()) {
            if (issue.getResolvedAt() == null) issue.setResolvedAt(java.time.Instant.now());
        } else {
            issue.setResolvedAt(null);
        }
    }

    @Transactional
    public String clone(AuthPrincipal principal, UUID issueId) {
        Issue source = requireIssue(principal, issueId);
        Project project = projectRepository.findForUpdate(source.getProject().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(project.getId(), principal.userId());

        User actor = currentUser(principal);
        int number = project.getIssueCounter() + 1;
        project.setIssueCounter(number);
        Instant now = Instant.now();

        Issue copy = new Issue();
        copy.setProject(project);
        copy.setSprint(source.getSprint());
        copy.setEpic(source.getEpic());
        copy.setParent(source.getParent());
        copy.setColumn(source.getColumn());
        copy.setVersion(source.getVersion());
        copy.setComponent(source.getComponent());
        copy.setNumber(number);
        copy.setKey(project.getKey() + "-" + number);
        copy.setTitle(source.getTitle() + " (copia)");
        copy.setDescription(source.getDescription());
        copy.setType(source.getType());
        copy.setIssueType(source.getIssueType());
        copy.setStatus(source.getStatus());
        copy.setPriority(source.getPriority());
        copy.setAssignee(source.getAssignee());
        copy.setReporter(actor);
        copy.setPoints(source.getPoints());
        copy.setRankPosition(issueRepository.maxRank(project.getId()) + 1024);
        copy.setLabels(new LinkedHashSet<>(source.getLabels()));
        copy.setCreatedAt(now);
        copy.setUpdatedAt(now);
        copy.setResolvedAt(source.getResolvedAt());
        issueRepository.save(copy);
        record(copy, actor, "created", null, copy.getKey() + " · clonada de " + source.getKey(), now);
        return copy.getKey();
    }

    @Transactional
    public void rank(AuthPrincipal principal, UUID issueId, UUID beforeId) {
        Issue issue = requireIssue(principal, issueId);
        Project project = issue.getProject();
        projectAccess.requireEditor(project.getId(), principal.userId());
        List<Issue> siblings = issueRepository.findAllInWorkspace(principal.workspaceId()).stream()
                .filter(item -> item.getProject().getId().equals(project.getId()))
                .filter(item -> !item.getId().equals(issueId))
                .sorted(java.util.Comparator.comparingLong(Issue::getRankPosition))
                .toList();

        long rank;
        if (beforeId == null) {
            rank = siblings.stream().mapToLong(Issue::getRankPosition).max().orElse(0L) + 1024;
        } else {
            Issue before = siblings.stream().filter(item -> item.getId().equals(beforeId)).findFirst()
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La tarea de referencia no pertenece al proyecto."));
            long target = before.getRankPosition();
            long previous = siblings.stream()
                    .filter(item -> item.getRankPosition() < target)
                    .mapToLong(Issue::getRankPosition)
                    .max()
                    .orElse(target - 2048);
            rank = previous + (target - previous) / 2;
            if (rank <= previous || rank >= target) {
                int targetIndex = siblings.indexOf(before);
                for (int index = 0; index < siblings.size(); index++) {
                    siblings.get(index).setRankPosition((index + 2L) * 1024L);
                }
                issueRepository.saveAll(siblings);
                rank = (targetIndex + 2L) * 1024L - 512L;
            }
        }
        issue.setRankPosition(rank);
    }

    @Transactional
    public void updateRecurrence(AuthPrincipal principal, UUID issueId, String value) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        Recurrence recurrence;
        try {
            recurrence = Recurrence.valueOf(value.toLowerCase(java.util.Locale.ROOT));
        } catch (RuntimeException error) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Frecuencia no válida.");
        }
        issue.setRecurrence(recurrence);
        issue.setRecurrenceNextAt(recurrence == Recurrence.none ? null : recurrence.next(java.time.Instant.now()));
        issue.setUpdatedAt(java.time.Instant.now());
        issueRepository.save(issue);
    }

    @Transactional
    public UUID addComment(AuthPrincipal principal, UUID issueId, String body) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireCommenter(issue.getProject().getId(), principal.userId());
        User author = currentUser(principal);
        Instant now = Instant.now();

        Comment comment = new Comment();
        comment.setIssue(issue);
        comment.setAuthor(author);
        comment.setBody(body.trim());
        comment.setCreatedAt(now);
        commentRepository.save(comment);
        notificationService.notifyComment(author, issue, body);

        issue.setUpdatedAt(now);
        return comment.getId();
    }

    @Transactional
    public void editComment(AuthPrincipal principal, UUID issueId, UUID commentId, String body) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        Comment comment = comment(issueId, commentId);
        if (!comment.getAuthor().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien escribió el comentario puede editarlo.");
        }
        comment.setBody(body.trim());
        comment.setEditedAt(Instant.now());
        issue.setUpdatedAt(Instant.now());
    }

    @Transactional
    public void deleteComment(AuthPrincipal principal, UUID issueId, UUID commentId) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        Comment comment = comment(issueId, commentId);
        boolean isAuthor = comment.getAuthor().getId().equals(principal.userId());
        boolean isManager = projectAccess.role(issue.getProject().getId(), principal.userId()) == ProjectRole.manager;
        if (!isAuthor && !isManager) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien escribió el comentario o un manager puede eliminarlo.");
        }
        attachmentService.deleteForComment(commentId);
        commentRepository.delete(comment);
        issue.setUpdatedAt(Instant.now());
    }

    private Comment comment(UUID issueId, UUID commentId) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El comentario no existe."));
        if (!comment.getIssue().getId().equals(issueId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El comentario no existe.");
        }
        return comment;
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID issueId) {
        Issue issue = requireIssue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        attachmentService.deleteForIssue(issueId);
        issueRepository.delete(issue);
    }

    private Hierarchy resolveHierarchy(
            AuthPrincipal principal,
            Project project,
            IssueType type,
            UUID epicId,
            UUID parentId,
            Issue current
    ) {
        if (type == IssueType.subtask) {
            if (parentId == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Una subtarea necesita una tarea padre.");
            }
            Issue parent = issueRepository.findInWorkspace(parentId, principal.workspaceId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La tarea padre no existe."));
            if (!parent.getProject().getId().equals(project.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "La tarea padre pertenece a otro proyecto.");
            }
            if (parent.getType() == IssueType.epic || parent.getType() == IssueType.subtask) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Una subtarea debe colgar de una historia, tarea o bug.");
            }
            if (current != null && parent.getId().equals(current.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Una tarea no puede ser su propia subtarea.");
            }
            return new Hierarchy(IssueType.subtask, parent.getEpic(), parent);
        }

        if (type == IssueType.epic) {
            if (epicId != null || parentId != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Una épica no puede tener padre ni épica.");
            }
            return new Hierarchy(IssueType.epic, null, null);
        }

        if (parentId != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Solo las subtareas pueden tener una tarea padre.");
        }

        Issue epic = null;
        if (epicId != null) {
            epic = issueRepository.findInWorkspace(epicId, principal.workspaceId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La épica no existe."));
            if (!epic.getProject().getId().equals(project.getId()) || epic.getType() != IssueType.epic) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "La épica debe pertenecer al proyecto.");
            }
            if (current != null && epic.getId().equals(current.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Una incidencia no puede ser su propia épica.");
            }
        }
        return new Hierarchy(type, epic, null);
    }

    private ProjectStatus resolveColumn(Project project, UUID columnId, Status legacyStatus, Issue current) {
        if (columnId != null) {
            return projectStatusRepository.findByIdAndProjectId(columnId, project.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La columna no pertenece al proyecto."));
        }
        if (legacyStatus != null && legacyStatus != Status.backlog) {
            return projectStatusRepository
                    .findFirstByProjectIdAndLegacyStatusOrderByPositionAsc(project.getId(), legacyStatus)
                    .orElseGet(() -> defaultColumn(project));
        }
        if (current != null && current.getColumn() != null) {
            return current.getColumn();
        }
        return defaultColumn(project);
    }

    private ProjectStatus defaultColumn(Project project) {
        return projectStatusRepository.findFirstByProjectIdOrderByPositionAsc(project.getId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.CONFLICT,
                        "El proyecto no tiene columnas de flujo configuradas."
                ));
    }

    private Status effectiveStatus(Project project, ProjectStatus column, Sprint sprint, IssueType type) {
        if (type == IssueType.epic) return Status.backlog;
        if (project.getBoardType() == BoardType.kanban) {
            return column == null ? Status.todo : column.getLegacyStatus();
        }
        if (sprint == null) return Status.backlog;
        return column == null ? Status.todo : column.getLegacyStatus();
    }

    private void validateTransition(Project project, ProjectStatus from, ProjectStatus to) {
        if (from == null || to == null || from.getId().equals(to.getId())) return;
        if (!transitionRepository.existsByProjectId(project.getId())) return;
        if (!transitionRepository.existsByProjectIdAndFromStatusIdAndToStatusId(
                project.getId(),
                from.getId(),
                to.getId()
        )) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "La transición de " + from.getName() + " a " + to.getName() + " no está permitida."
            );
        }
    }

    private void validateWip(Project project, Sprint sprint, ProjectStatus column, Issue current) {        if (column == null || column.getWipLimit() == null) return;
        if (project.getBoardType() != BoardType.kanban && sprint == null) return;
        if (current != null && current.getColumn() != null
                && current.getColumn().getId().equals(column.getId())) {
            return;
        }

        long count = project.getBoardType() == BoardType.kanban
                ? issueRepository.countByProjectIdAndColumnId(project.getId(), column.getId())
                : issueRepository.countBySprintIdAndColumnId(sprint.getId(), column.getId());

        if (count >= column.getWipLimit()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "La columna " + column.getName() + " alcanzó su límite WIP."
            );
        }
    }

    private String statusName(ProjectStatus column, Status legacy) {
        return column == null ? statusLabel(legacy) : column.getName();
    }

    private Issue requireIssue(AuthPrincipal principal, UUID issueId) {
        Issue issue = issueRepository.findInWorkspace(issueId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
        projectAccess.requireRead(issue.getProject().getId(), principal.userId());
        return issue;
    }

    private User currentUser(AuthPrincipal principal) {
        return userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu sesión ya no es válida."));
    }

    private void requireWorkspace(Project project, AuthPrincipal principal) {
        if (!project.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No tienes acceso a ese proyecto.");
        }
    }

    private Sprint resolveSprint(Project project, UUID sprintId) {
        if (sprintId == null) return null;
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "El sprint no existe."));
        if (!sprint.getProject().getId().equals(project.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El sprint pertenece a otro proyecto.");
        }
        return sprint;
    }

    private ProjectIssueType resolveIssueType(Project project, UUID issueTypeId) {
        if (issueTypeId == null) return null;
        return projectIssueTypeRepository.findByIdAndProjectId(issueTypeId, project.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "El tipo no pertenece al proyecto."));
    }

    private ProjectVersion resolveVersion(Project project, UUID versionId) {        if (versionId == null) return null;
        return projectVersionRepository.findByIdAndProjectId(versionId, project.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La versión no existe en el proyecto."));
    }

    private ProjectComponent resolveComponent(Project project, UUID componentId) {
        if (componentId == null) return null;
        return projectComponentRepository.findByIdAndProjectId(componentId, project.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "El componente no existe en el proyecto."));
    }

    private User resolveAssignee(AuthPrincipal principal, UUID projectId, UUID assigneeId) {
        if (assigneeId == null) return null;
        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(principal.workspaceId(), assigneeId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Esa persona no pertenece al espacio de trabajo.");
        }
        if (!projectAccess.isMember(projectId, assigneeId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Esa persona no pertenece al proyecto.");
        }
        return userRepository.findById(assigneeId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "La persona no existe."));
    }

    private Set<Label> resolveLabels(Workspace workspace, List<String> names) {
        Set<Label> labels = new LinkedHashSet<>();
        if (names == null) return labels;

        names.stream()
                .filter(Objects::nonNull)
                .map(Text::normalizeLabel)
                .filter(name -> !name.isEmpty())
                .distinct()
                .limit(8)
                .forEach(name -> {
                    if (name.length() > 50) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Una etiqueta es demasiado larga.");
                    }
                    Label label = labelRepository.findByWorkspaceIdAndNameIgnoreCase(workspace.getId(), name)
                            .orElseGet(() -> {
                                Label created = new Label();
                                created.setWorkspace(workspace);
                                created.setName(name);
                                return labelRepository.save(created);
                            });
                    labels.add(label);
                });
        return labels;
    }

    private void applyStatus(Issue issue, Status status, Instant now) {
        issue.setStatus(status);
        if (status.isCompleted()) {
            if (issue.getResolvedAt() == null) issue.setResolvedAt(now);
        } else {
            issue.setResolvedAt(null);
        }
    }

    private String dateText(java.time.LocalDate value) {
        return value == null ? null : value.toString();
    }

    private void recordMovement(Issue issue, User actor, Sprint fromSprint, Sprint toSprint, ProjectStatus fromColumn, ProjectStatus toColumn, Status fromStatus, Status toStatus, Instant now) {
        for (IssueMovement previous : movementRepository.findAllByIssueIdOrderByCreatedAtDesc(issue.getId())) {
            previous.setSuperseded(true);
        }
        IssueMovement movement = new IssueMovement();
        movement.setIssueId(issue.getId());
        movement.setActorId(actor == null ? null : actor.getId());
        movement.setFromSprintId(fromSprint == null ? null : fromSprint.getId());
        movement.setToSprintId(toSprint == null ? null : toSprint.getId());
        movement.setFromColumnId(fromColumn == null ? null : fromColumn.getId());
        movement.setToColumnId(toColumn == null ? null : toColumn.getId());
        movement.setFromStatus(fromStatus.name());
        movement.setToStatus(toStatus.name());
        movement.setCreatedAt(now);
        movementRepository.save(movement);
    }

    private void recordIfChanged(
            Issue issue,
            User actor,
            String field,
            String oldValue,
            String newValue,
            Instant now
    ) {
        if (Objects.equals(oldValue, newValue)) return;
        record(issue, actor, field, oldValue, newValue, now);
    }

    private void record(Issue issue, User actor, String field, String oldValue, String newValue, Instant now) {
        IssueHistory history = new IssueHistory();
        history.setIssue(issue);
        history.setActor(actor);
        history.setField(field);
        history.setOldValue(oldValue);
        history.setNewValue(newValue);
        history.setCreatedAt(now);
        historyRepository.save(history);
    }

    private String userName(User user) {
        return user == null ? null : user.getName();
    }

    private String issueKey(Issue issue) {
        return issue == null ? null : issue.getKey() + " · " + issue.getTitle();
    }

    private String sprintName(Sprint sprint) {
        return sprint == null ? "Backlog" : sprint.getName();
    }

    private String versionName(ProjectVersion version) {
        return version == null ? null : version.getName();
    }

    private String componentName(ProjectComponent component) {
        return component == null ? null : component.getName();
    }

    private String statusLabel(Status status) {
        return switch (status) {
            case backlog -> "Backlog";
            case todo -> "Por hacer";
            case progress -> "En curso";
            case review -> "En revisión";
            case done -> "Listo";
            case implemented -> "Implementada";
        };
    }

    private record Hierarchy(IssueType type, Issue epic, Issue parent) {
    }

    private void applyPlanDates(Issue issue, LocalDate startDate, LocalDate dueDate) {
        if (startDate != null && dueDate != null && dueDate.isBefore(startDate)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La fecha de fin no puede ser anterior al inicio.");
        }
        issue.setStartDate(startDate);
        issue.setDueDate(dueDate);
    }
}
