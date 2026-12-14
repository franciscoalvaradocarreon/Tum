package com.tum.absence;

import com.tum.auth.AuthPrincipal;
import com.tum.calendar.CalendarService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.MemberRole;
import com.tum.workspace.WorkspaceMember;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AbsenceService {
    private final AbsenceRepository absences;
    private final WorkspaceMemberRepository members;
    private final UserRepository users;
    private final CalendarService calendarService;

    public AbsenceService(AbsenceRepository absences, WorkspaceMemberRepository members, UserRepository users, CalendarService calendarService) {
        this.absences = absences;
        this.members = members;
        this.users = users;
        this.calendarService = calendarService;
    }

    @Transactional(readOnly = true)
    public List<AbsenceDtos.AbsenceDto> list(AuthPrincipal principal) {
        return absences.findAllByWorkspaceIdOrderByStartDateAsc(principal.workspaceId()).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public AbsenceDtos.AbsenceDto create(AuthPrincipal principal, AbsenceDtos.CreateAbsenceRequest request) {
        WorkspaceMember me = members.findByWorkspaceIdAndUserId(principal.workspaceId(), principal.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "No perteneces a este espacio."));
        String kind = request.kind().trim().toLowerCase();
        if (!kind.equals("vacation") && !kind.equals("holiday")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de ausencia inválido.");
        }
        if (request.endDate().isBefore(request.startDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha final no puede ser anterior al inicio.");
        }
        UUID userId = request.userId();
        if (kind.equals("holiday")) {
            if (me.getRole() != MemberRole.owner) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo la persona propietaria puede registrar días no laborables.");
            }
            userId = null;
        } else {
            if (userId == null) userId = principal.userId();
            if (!userId.equals(principal.userId()) && me.getRole() != MemberRole.owner) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo la persona propietaria puede registrar vacaciones de otra persona.");
            }
            if (!members.existsByWorkspaceIdAndUserId(principal.workspaceId(), userId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La persona no pertenece al espacio.");
            }
        }
        Absence absence = new Absence();
        absence.setWorkspaceId(principal.workspaceId());
        absence.setUserId(userId);
        absence.setStartDate(request.startDate());
        absence.setEndDate(request.endDate());
        absence.setKind(kind);
        absence.setNote(request.note() == null ? null : request.note().trim());
        absence.setCreatedAt(Instant.now());
        Absence saved = absences.save(absence);
        if (kind.equals("holiday")) calendarService.recalculate(principal.workspaceId());
        return toDto(saved);
    }

    private AbsenceDtos.AbsenceDto toDto(Absence absence) {
        String name = absence.getUserId() == null
                ? "Todo el equipo"
                : users.findById(absence.getUserId()).map(User::getName).orElse("Persona");
        return new AbsenceDtos.AbsenceDto(absence.getId(), absence.getUserId(), name,
                absence.getStartDate(), absence.getEndDate(), absence.getKind(), absence.getNote());
    }
}
