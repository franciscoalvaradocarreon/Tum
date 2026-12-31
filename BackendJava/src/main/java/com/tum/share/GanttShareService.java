package com.tum.share;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.issue.IssueType;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import com.tum.sprint.Sprint;
import com.tum.sprint.SprintRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class GanttShareService {

    private static final Duration LINK_TTL = Duration.ofDays(30);

    private final GanttShareLinkRepository links;
    private final ProjectRepository projects;
    private final ProjectAccessService projectAccess;
    private final SprintRepository sprints;
    private final IssueRepository issues;

    public GanttShareService(
            GanttShareLinkRepository links,
            ProjectRepository projects,
            ProjectAccessService projectAccess,
            SprintRepository sprints,
            IssueRepository issues
    ) {
        this.links = links;
        this.projects = projects;
        this.projectAccess = projectAccess;
        this.sprints = sprints;
        this.issues = issues;
    }

    @Transactional(readOnly = true)
    public GanttShareDtos.LinkStatus status(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        Instant now = Instant.now();
        return links.findAllByProjectIdAndWorkspaceIdOrderByCreatedAtDesc(projectId, principal.workspaceId())
                .stream()
                .filter(link -> active(link, now))
                .findFirst()
                .map(link -> new GanttShareDtos.LinkStatus(true, link.getCreatedAt(), link.getExpiresAt()))
                .orElse(new GanttShareDtos.LinkStatus(false, null, null));
    }

    @Transactional
    public GanttShareDtos.CreatedLink create(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        Instant now = Instant.now();
        for (GanttShareLink link : links.findAllByProjectIdAndWorkspaceIdOrderByCreatedAtDesc(projectId, principal.workspaceId())) {
            if (link.getRevokedAt() == null && link.getExpiresAt().isAfter(now)) {
                link.setRevokedAt(now);
                links.save(link);
            }
        }
        String token = SecureTokens.random();
        GanttShareLink link = new GanttShareLink();
        link.setProjectId(projectId);
        link.setWorkspaceId(principal.workspaceId());
        link.setTokenHash(SecureTokens.hash(token));
        link.setCreatedBy(principal.userId());
        link.setCreatedAt(now);
        link.setExpiresAt(now.plus(LINK_TTL));
        links.save(link);
        return new GanttShareDtos.CreatedLink(token, link.getExpiresAt());
    }

    @Transactional
    public void revoke(AuthPrincipal principal, UUID projectId) {
        project(principal, projectId);
        Instant now = Instant.now();
        for (GanttShareLink link : links.findAllByProjectIdAndWorkspaceIdOrderByCreatedAtDesc(projectId, principal.workspaceId())) {
            if (link.getRevokedAt() == null) {
                link.setRevokedAt(now);
                links.save(link);
            }
        }
    }

    @Transactional(readOnly = true)
    public GanttShareDtos.Snapshot snapshot(String token) {
        if (token == null || token.isBlank()) {
            throw unavailable();
        }
        Instant now = Instant.now();
        GanttShareLink link = links.findByTokenHash(SecureTokens.hash(token))
                .filter(candidate -> active(candidate, now))
                .orElseThrow(this::unavailable);
        Project project = projects.findByIdAndWorkspaceId(link.getProjectId(), link.getWorkspaceId())
                .orElseThrow(this::unavailable);
        List<Issue> workItems = issues.findAllInWorkspace(link.getWorkspaceId()).stream()
                .filter(issue -> issue.getProject().getId().equals(project.getId()))
                .filter(issue -> issue.getType() != IssueType.epic && issue.getType() != IssueType.subtask)
                .sorted(Comparator.comparingInt(Issue::getNumber))
                .toList();
        List<Issue> dated = workItems.stream().filter(this::hasAnyDate).toList();
        int undatedCount = (int) workItems.stream().filter(issue -> !hasAnyDate(issue)).count();
        List<GanttShareDtos.Group> groups = new ArrayList<>();
        for (Sprint sprint : sprints.findByProjectIdOrderByStartDateAsc(project.getId())) {
            List<GanttShareDtos.Task> tasks = dated.stream()
                    .filter(issue -> issue.getSprint() != null && issue.getSprint().getId().equals(sprint.getId()))
                    .map(this::task)
                    .toList();
            if (!tasks.isEmpty()) {
                groups.add(new GanttShareDtos.Group(sprint.getName(), sprint.getTheme(), tasks));
            }
        }
        List<GanttShareDtos.Task> noSprint = dated.stream()
                .filter(issue -> issue.getSprint() == null)
                .map(this::task)
                .toList();
        if (!noSprint.isEmpty()) {
            groups.add(new GanttShareDtos.Group("Sin sprint", "", noSprint));
        }
        return new GanttShareDtos.Snapshot(
                project.getKey(),
                project.getName(),
                project.getBoardType().name(),
                now,
                undatedCount,
                groups
        );
    }

    private GanttShareDtos.Task task(Issue issue) {
        return new GanttShareDtos.Task(
                issue.getKey(),
                issue.getTitle(),
                issue.getStatus().name(),
                issue.getPriority().name(),
                issue.getPoints(),
                issue.getStartDate() == null ? null : issue.getStartDate().toString(),
                issue.getDueDate() == null ? null : issue.getDueDate().toString()
        );
    }

    private boolean hasAnyDate(Issue issue) {
        return issue.getStartDate() != null || issue.getDueDate() != null;
    }

    private boolean active(GanttShareLink link, Instant now) {
        return link.getRevokedAt() == null && link.getExpiresAt().isAfter(now);
    }

    private Project project(AuthPrincipal principal, UUID projectId) {
        Project project = projects.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        projectAccess.requireEditor(projectId, principal.userId());
        return project;
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.NOT_FOUND, "El enlace no está disponible o caducó.");
    }
}
