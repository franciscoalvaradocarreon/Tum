package com.tum.planning;

import com.tum.absence.Absence;
import com.tum.absence.AbsenceRepository;
import com.tum.auth.AuthPrincipal;
import com.tum.calendar.CalendarService;
import com.tum.issue.*;
import com.tum.project.Project;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRepository;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class PlanningService {
    private final ProjectAccessService access;
    private final ProjectRepository projects;
    private final IssueRepository issues;
    private final IssueLinkRepository links;
    private final IssueHistoryRepository history;
    private final UserRepository users;
    private final AbsenceRepository absences;
    private final CalendarService calendar;

    public PlanningService(ProjectAccessService access, ProjectRepository projects, IssueRepository issues,
                           IssueLinkRepository links, IssueHistoryRepository history, UserRepository users,
                           AbsenceRepository absences, CalendarService calendar) {
        this.access = access; this.projects = projects; this.issues = issues; this.links = links;
        this.history = history; this.users = users; this.absences = absences; this.calendar = calendar;
    }

    @Transactional
    public void plan(AuthPrincipal principal, UUID projectId, String mode) {
        Project project = projects.findByIdAndWorkspaceId(projectId, principal.workspaceId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El proyecto no existe."));
        access.requireEditor(projectId, principal.userId());
        if (!mode.equals("today") && !mode.equals("compact")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Modo de planificaciÃ³n invÃ¡lido.");
        }
        List<Issue> all = issues.findAllInWorkspace(principal.workspaceId()).stream()
                .filter(issue -> issue.getProject().getId().equals(projectId))
                .filter(issue -> issue.getType() != IssueType.epic && issue.getType() != IssueType.subtask)
                .filter(issue -> !issue.getStatus().isCompleted())
                .toList();
        Map<UUID, Issue> byId = new HashMap<>();
        all.forEach(issue -> byId.put(issue.getId(), issue));
        List<IssueLink> blockers = links.findAllInWorkspace(principal.workspaceId()).stream()
                .filter(link -> link.getType() == IssueLinkType.blocks)
                .filter(link -> byId.containsKey(link.getSource().getId()) && byId.containsKey(link.getTarget().getId()))
                .toList();
        List<Issue> ordered = topological(all, blockers);
        Set<Integer> workingDays = Set.copyOf(calendar.workingDays(principal));
        Set<LocalDate> holidays = holidays(principal.workspaceId());
        LocalDate today = LocalDate.now();
        User actor = users.findById(principal.userId()).orElse(null);
        Instant now = Instant.now();
        for (Issue issue : ordered) {
            LocalDate start = issue.getStartDate();
            LocalDate due = issue.getDueDate();
            boolean unscheduled = start == null && due == null;
            if (mode.equals("today") && !unscheduled) continue;
            long duration = start != null && due != null ? Math.max(1, ChronoUnit.DAYS.between(start, due) + 1) : 1;
            LocalDate earliest = mode.equals("compact") ? (start == null ? today : start) : today;
            for (IssueLink link : blockers) {
                if (!link.getTarget().getId().equals(issue.getId())) continue;
                Issue source = link.getSource();
                LocalDate sourceDue = source.getDueDate() != null ? source.getDueDate() : source.getStartDate();
                if (sourceDue != null) earliest = latest(earliest, sourceDue.plusDays(1));
            }
            LocalDate newStart = nextWorking(earliest, workingDays, holidays);
            LocalDate newDue = nextWorking(newStart.plusDays(Math.max(0, duration - 1)), workingDays, holidays);
            if (unscheduled || !newStart.equals(start) || !newDue.equals(due)) {
                if (!Objects.equals(start, newStart)) record(issue, actor, "startDate", start == null ? null : start.toString(), newStart.toString(), now);
                if (!Objects.equals(due, newDue)) record(issue, actor, "dueDate", due == null ? null : due.toString(), newDue.toString(), now);
                issue.setStartDate(newStart);
                issue.setDueDate(newDue);
                issue.setUpdatedAt(now);
            }
        }
    }

    private List<Issue> topological(List<Issue> issues, List<IssueLink> links) {
        Map<UUID, Integer> incoming = new HashMap<>();
        Map<UUID, List<IssueLink>> outgoing = new HashMap<>();
        for (Issue issue : issues) incoming.put(issue.getId(), 0);
        for (IssueLink link : links) {
            incoming.merge(link.getTarget().getId(), 1, Integer::sum);
            outgoing.computeIfAbsent(link.getSource().getId(), key -> new ArrayList<>()).add(link);
        }
        Deque<Issue> queue = new ArrayDeque<>();
        issues.forEach(issue -> { if (incoming.get(issue.getId()) == 0) queue.add(issue); });
        List<Issue> ordered = new ArrayList<>();
        while (!queue.isEmpty()) {
            Issue issue = queue.removeFirst();
            ordered.add(issue);
            for (IssueLink link : outgoing.getOrDefault(issue.getId(), List.of())) {
                UUID target = link.getTarget().getId();
                int left = incoming.merge(target, -1, Integer::sum);
                if (left == 0) issues.stream().filter(item -> item.getId().equals(target)).findFirst().ifPresent(queue::add);
            }
        }
        return ordered;
    }

    private Set<LocalDate> holidays(UUID workspaceId) {
        Set<LocalDate> result = new TreeSet<>();
        for (Absence absence : absences.findAllByWorkspaceIdOrderByStartDateAsc(workspaceId)) {
            if (!"holiday".equals(absence.getKind())) continue;
            LocalDate date = absence.getStartDate();
            while (!date.isAfter(absence.getEndDate())) { result.add(date); date = date.plusDays(1); }
        }
        return result;
    }

    private LocalDate nextWorking(LocalDate date, Set<Integer> workingDays, Set<LocalDate> holidays) {
        LocalDate cursor = date;
        for (int attempt = 0; attempt < 370; attempt++) {
            DayOfWeek day = cursor.getDayOfWeek();
            if (workingDays.contains(day.getValue()) && !holidays.contains(cursor)) return cursor;
            cursor = cursor.plusDays(1);
        }
        return cursor;
    }

    private LocalDate latest(LocalDate left, LocalDate right) { return left.isAfter(right) ? left : right; }

    private void record(Issue issue, User actor, String field, String oldValue, String newValue, Instant now) {
        IssueHistory entry = new IssueHistory();
        entry.setIssue(issue); entry.setActor(actor); entry.setField(field);
        entry.setOldValue(oldValue); entry.setNewValue(newValue); entry.setCreatedAt(now);
        history.save(entry);
    }
}
