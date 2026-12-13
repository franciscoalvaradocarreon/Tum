package com.tum.sprint;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.issue.Status;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import com.tum.project.ProjectStatusRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SprintService {

    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+)");

    private final SprintRepository sprintRepository;
    private final ProjectRepository projectRepository;
    private final IssueRepository issueRepository;
    private final ProjectAccessService projectAccess;
    private final ProjectStatusRepository projectStatusRepository;

    public SprintService(
            SprintRepository sprintRepository,
            ProjectRepository projectRepository,
            IssueRepository issueRepository,
            ProjectAccessService projectAccess,
            ProjectStatusRepository projectStatusRepository
    ) {
        this.sprintRepository = sprintRepository;
        this.projectRepository = projectRepository;
        this.issueRepository = issueRepository;
        this.projectAccess = projectAccess;
        this.projectStatusRepository = projectStatusRepository;
    }

    @Transactional
    public void create(AuthPrincipal principal, SprintDtos.CreateSprintRequest request) {
        Project project = projectRepository.findByIdAndWorkspaceId(request.projectId(), principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(project.getId(), principal.userId());

        List<Sprint> existing = sprintRepository.findByProjectIdOrderByStartDateAsc(project.getId());
        int nextNumber = existing.stream()
                .map(Sprint::getName)
                .map(NUMBER_PATTERN::matcher)
                .filter(Matcher::find)
                .mapToInt(matcher -> Integer.parseInt(matcher.group(1)))
                .max()
                .orElse(0) + 1;

        ZoneId zone = ZoneId.systemDefault();
        Sprint latest = existing.stream()
                .max(Comparator.comparing(Sprint::getEndDate))
                .orElse(null);

        LocalDate startDay = latest == null
                ? LocalDate.now(zone).plusDays(1)
                : latest.getEndDate().atZone(zone).toLocalDate().plusDays(1);
        LocalDateTime start = LocalDateTime.of(startDay, LocalTime.of(9, 0));
        LocalDateTime end = LocalDateTime.of(startDay.plusDays(13), LocalTime.of(18, 0));

        boolean activate = Boolean.TRUE.equals(request.activate())
                && !sprintRepository.existsByProjectIdAndState(project.getId(), SprintState.active);

        Sprint sprint = new Sprint();
        sprint.setProject(project);
        sprint.setName("Sprint " + nextNumber);
        sprint.setTheme("Sin definir");
        sprint.setStartDate(start.atZone(zone).toInstant());
        sprint.setEndDate(end.atZone(zone).toInstant());
        sprint.setState(activate ? SprintState.active : SprintState.future);
        sprint.setCommitted(0);
        sprintRepository.save(sprint);
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID sprintId) {
        Sprint sprint = sprintRepository.findInWorkspace(sprintId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El sprint no existe."));
        projectAccess.requireEditor(sprint.getProject().getId(), principal.userId());
        if (sprint.getState() == SprintState.active) {
            throw new ApiException(HttpStatus.CONFLICT, "No se puede eliminar un sprint en curso.");
        }
        List<Issue> issues = issueRepository.findAllBySprintId(sprint.getId());
        issues.forEach(issue -> issue.setSprint(null));
        issueRepository.saveAll(issues);
        sprintRepository.delete(sprint);
    }

    @Transactional
    public void updateTheme(AuthPrincipal principal, UUID sprintId, String theme) {
        Sprint sprint = sprintRepository.findInWorkspace(sprintId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El sprint no existe."));
        projectAccess.requireEditor(sprint.getProject().getId(), principal.userId());
        sprint.setTheme(theme == null ? "" : theme.trim());
        sprintRepository.save(sprint);
    }

    @Transactional
    public void start(AuthPrincipal principal, UUID sprintId) {
        Sprint sprint = sprintRepository.findInWorkspace(sprintId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El sprint no existe."));
        projectAccess.requireEditor(sprint.getProject().getId(), principal.userId());

        if (sprint.getState() != SprintState.future) {
            throw new ApiException(HttpStatus.CONFLICT, "Solo se puede iniciar un sprint pendiente.");
        }
        if (sprintRepository.existsByProjectIdAndState(sprint.getProject().getId(), SprintState.active)) {
            throw new ApiException(HttpStatus.CONFLICT, "Ya hay un sprint en curso en este proyecto.");
        }

        List<Issue> issues = issueRepository.findAllBySprintId(sprint.getId());
        for (Issue issue : issues) {
            issue.setBaselineStartDate(issue.getStartDate());
            issue.setBaselineDueDate(issue.getDueDate());
        }
        sprint.setCommitted(issues.stream().mapToInt(Issue::getPoints).sum());
        sprint.setState(SprintState.active);
    }

    @Transactional
    public void complete(AuthPrincipal principal, UUID sprintId) {
        Sprint sprint = sprintRepository.findInWorkspace(sprintId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El sprint no existe."));
        projectAccess.requireEditor(sprint.getProject().getId(), principal.userId());

        if (sprint.getState() != SprintState.active) {
            throw new ApiException(HttpStatus.CONFLICT, "El sprint no está en curso.");
        }

        Instant now = Instant.now();
        var todoColumn = projectStatusRepository
                .findFirstByProjectIdAndLegacyStatusOrderByPositionAsc(sprint.getProject().getId(), Status.todo)
                .orElse(null);
        List<Issue> issues = issueRepository.findAllBySprintId(sprint.getId());
        for (Issue issue : issues) {
            if (issue.getStatus() != Status.done) {
                issue.setSprint(null);
                issue.setColumn(todoColumn);
                issue.setStatus(Status.backlog);
                issue.setResolvedAt(null);
                issue.setUpdatedAt(now);
            }
        }

        sprint.setState(SprintState.closed);
        sprint.setClosedAt(now);

        sprintRepository.findByProjectIdOrderByStartDateAsc(sprint.getProject().getId()).stream()
                .filter(candidate -> candidate.getState() == SprintState.future)
                .min(Comparator.comparing(Sprint::getStartDate))
                .ifPresent(next -> {
                    List<Issue> nextIssues = issueRepository.findAllBySprintId(next.getId());
                    next.setCommitted(nextIssues.stream().mapToInt(Issue::getPoints).sum());
                    next.setState(SprintState.active);
                });
    }
}
