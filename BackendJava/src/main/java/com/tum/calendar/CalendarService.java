package com.tum.calendar;

import com.tum.absence.Absence;
import com.tum.absence.AbsenceRepository;
import com.tum.auth.AuthPrincipal;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.workspace.MemberRole;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

@Service
public class CalendarService {
    private final WorkspaceCalendarRepository calendars;
    private final AbsenceRepository absences;
    private final IssueRepository issues;
    private final WorkspaceMemberRepository members;

    public CalendarService(WorkspaceCalendarRepository calendars, AbsenceRepository absences, IssueRepository issues, WorkspaceMemberRepository members) {
        this.calendars = calendars;
        this.absences = absences;
        this.issues = issues;
        this.members = members;
    }

    @Transactional
    public WorkspaceCalendar getOrCreate(UUID workspaceId) {
        return calendars.findById(workspaceId).orElseGet(() -> {
            WorkspaceCalendar calendar = new WorkspaceCalendar();
            calendar.setWorkspaceId(workspaceId);
            calendar.setUpdatedAt(Instant.now());
            return calendars.save(calendar);
        });
    }

    @Transactional(readOnly = true)
    public List<Integer> workingDays(AuthPrincipal principal) {
        WorkspaceCalendar calendar = calendars.findById(principal.workspaceId()).orElse(null);
        return parse(calendar == null ? "1,2,3,4,5" : calendar.getWorkingDays());
    }

    @Transactional
    public Settings settings(AuthPrincipal principal) {
        WorkspaceCalendar calendar = getOrCreate(principal.workspaceId());
        return new Settings(parse(calendar.getWorkingDays()), calendar.getHoursPerDay().doubleValue());
    }

    @Transactional
    public Settings updateHours(AuthPrincipal principal, double hoursPerDay, List<Integer> days) {
        WorkspaceMember me = members.findByWorkspaceIdAndUserId(principal.workspaceId(), principal.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "No perteneces a este espacio."));
        if (me.getRole() != MemberRole.owner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo la persona propietaria puede cambiar la jornada laboral.");
        }
        if (!(hoursPerDay >= 0.5 && hoursPerDay <= 24)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La jornada debe estar entre 0.5 y 24 horas.");
        }
        WorkspaceCalendar calendar = getOrCreate(principal.workspaceId());
        calendar.setHoursPerDay(java.math.BigDecimal.valueOf(hoursPerDay));
        calendar.setUpdatedAt(Instant.now());
        calendars.save(calendar);
        if (days != null && !days.isEmpty()) update(principal, days);
        return new Settings(parse(calendar.getWorkingDays()), calendar.getHoursPerDay().doubleValue());
    }

    public record Settings(List<Integer> workingDays, double hoursPerDay) {}

    @Transactional
    public List<Integer> update(AuthPrincipal principal, List<Integer> days) {
        WorkspaceMember me = members.findByWorkspaceIdAndUserId(principal.workspaceId(), principal.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "No perteneces a este espacio."));
        if (me.getRole() != MemberRole.owner) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo la persona propietaria puede cambiar la semana laboral.");
        }
        TreeSet<Integer> normalized = new TreeSet<>();
        for (Integer day : days) if (day != null && day >= 1 && day <= 7) normalized.add(day);
        if (normalized.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona al menos un dÃ­a laborable.");
        WorkspaceCalendar calendar = getOrCreate(principal.workspaceId());
        calendar.setWorkingDays(normalized.stream().map(String::valueOf).reduce((a, b) -> a + "," + b).orElse("1,2,3,4,5"));
        calendar.setUpdatedAt(Instant.now());
        calendars.save(calendar);
        recalculate(principal.workspaceId());
        return List.copyOf(normalized);
    }

    @Transactional
    public int recalculate(UUID workspaceId) {
        Set<Integer> workingDays = Set.copyOf(parse(getOrCreate(workspaceId).getWorkingDays()));
        Set<LocalDate> holidays = new TreeSet<>();
        for (Absence absence : absences.findAllByWorkspaceIdOrderByStartDateAsc(workspaceId)) {
            if (!"holiday".equals(absence.getKind())) continue;
            LocalDate date = absence.getStartDate();
            while (!date.isAfter(absence.getEndDate())) { holidays.add(date); date = date.plusDays(1); }
        }
        int changed = 0;
        for (Issue issue : issues.findAllInWorkspace(workspaceId)) {
            LocalDate start = issue.getStartDate();
            LocalDate due = issue.getDueDate();
            if (start == null && due == null) continue;
            LocalDate nextStart = start;
            LocalDate nextDue = due;
            if (start != null) {
                long duration = due == null ? 0 : ChronoUnit.DAYS.between(start, due);
                nextStart = nextWorking(start, workingDays, holidays);
                nextDue = due == null ? null : nextWorking(nextStart.plusDays(duration), workingDays, holidays);
            } else if (due != null) {
                nextDue = nextWorking(due, workingDays, holidays);
            }
            if (!java.util.Objects.equals(start, nextStart) || !java.util.Objects.equals(due, nextDue)) {
                issue.setStartDate(nextStart);
                issue.setDueDate(nextDue);
                changed++;
            }
        }
        return changed;
    }

    public static List<Integer> parse(String value) {
        return java.util.Arrays.stream(value.split(",")).map(String::trim).filter(s -> !s.isEmpty()).map(Integer::valueOf).toList();
    }

    private LocalDate nextWorking(LocalDate date, Set<Integer> workingDays, Set<LocalDate> holidays) {
        LocalDate cursor = date;
        for (int attempts = 0; attempts < 370; attempts++) {
            DayOfWeek day = cursor.getDayOfWeek();
            if (workingDays.contains(day.getValue()) && !holidays.contains(cursor)) return cursor;
            cursor = cursor.plusDays(1);
        }
        return cursor;
    }
}
