package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class TicketService {
    private final TicketRepository tickets;
    private final TicketCommentRepository comments;
    private final WorkspaceRepository workspaces;
    private final WorkspaceMemberRepository members;
    private final UserRepository users;
    private final IssueRepository issues;

    public TicketService(TicketRepository tickets, TicketCommentRepository comments,
                         WorkspaceRepository workspaces, WorkspaceMemberRepository members,
                         UserRepository users, IssueRepository issues) {
        this.tickets = tickets; this.comments = comments; this.workspaces = workspaces;
        this.members = members; this.users = users; this.issues = issues;
    }

    @Transactional(readOnly = true)
    public List<TicketDtos.TicketDto> list(AuthPrincipal principal) {
        return tickets.findAllByWorkspaceIdOrderByCreatedAtDesc(principal.workspaceId())
                .stream().map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public List<TicketDtos.TicketDto> forIssue(AuthPrincipal principal, UUID issueId) {
        return tickets.findAllByIssueIdOrderByCreatedAtDesc(issueId)
                .stream().filter(t -> t.getWorkspace().getId().equals(principal.workspaceId()))
                .map(this::dto).toList();
    }

    @Transactional
    public TicketDtos.TicketDto create(AuthPrincipal principal, TicketDtos.CreateTicketRequest request) {
        Workspace workspace = workspaces.findById(principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El espacio no existe."));
        User requester = user(principal.userId());
        int number = tickets.maxNumber(principal.workspaceId()) + 1;
        Instant now = Instant.now();
        Ticket ticket = new Ticket();
        ticket.setWorkspace(workspace);
        ticket.setNumber(number);
        ticket.setKey("TCK-" + number);
        ticket.setTitle(request.title().trim());
        ticket.setDescription(request.description() == null ? "" : request.description().trim());
        ticket.setRequester(requester);
        ticket.setCategory(request.category() == null || request.category().isBlank() ? "General" : request.category().trim());
        ticket.setPriority(request.priority());
        ticket.setStatus(TicketStatus.nuevo);
        ticket.setSlaMinutes(slaMinutes(request.priority()));
        ticket.setDueAt(now.plus(ticket.getSlaMinutes(), ChronoUnit.MINUTES));
        ticket.setCreatedAt(now); ticket.setUpdatedAt(now);
        return dto(tickets.save(ticket));
    }

    @Transactional
    public TicketDtos.TicketDto update(AuthPrincipal principal, UUID id, TicketDtos.UpdateTicketRequest request) {
        Ticket ticket = find(principal, id);
        if (request.title() != null && !request.title().isBlank()) ticket.setTitle(request.title().trim());
        if (request.description() != null) ticket.setDescription(request.description().trim());
        if (request.category() != null && !request.category().isBlank()) ticket.setCategory(request.category().trim());
        if (request.priority() != null) {
            ticket.setPriority(request.priority());
            ticket.setSlaMinutes(slaMinutes(request.priority()));
        }
        if (request.assigneeId() != null) ticket.setAssignee(request.assigneeId() == null ? null : user(request.assigneeId()));
        if (request.issueId() != null) {
            Issue issue = issues.findInWorkspace(request.issueId(), principal.workspaceId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
            ticket.setIssue(issue);
        }
        if (request.status() != null) {
            ticket.setStatus(request.status());
            ticket.setResolvedAt(request.status() == TicketStatus.resuelto || request.status() == TicketStatus.cerrado ? Instant.now() : null);
        }
        ticket.setUpdatedAt(Instant.now());
        return dto(ticket);
    }

    @Transactional
    public TicketDtos.TicketDto comment(AuthPrincipal principal, UUID id, String body) {
        Ticket ticket = find(principal, id);
        TicketComment comment = new TicketComment();
        comment.setTicket(ticket); comment.setAuthor(user(principal.userId()));
        comment.setBody(body.trim()); comment.setCreatedAt(Instant.now());
        comments.save(comment); ticket.setUpdatedAt(Instant.now());
        return dto(ticket);
    }

    private Ticket find(AuthPrincipal principal, UUID id) {
        return tickets.findByIdAndWorkspaceId(id, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El ticket no existe."));
    }

    private User user(UUID id) {
        return users.findById(id).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "La cuenta no existe."));
    }

    private int slaMinutes(TicketPriority priority) {
        return switch (priority) {
            case urgente -> 240;
            case alta -> 480;
            case media -> 1440;
            case baja -> 4320;
        };
    }

    private TicketDtos.TicketDto dto(Ticket t) {
        boolean breached = t.getResolvedAt() == null && t.getDueAt().isBefore(Instant.now());
        return new TicketDtos.TicketDto(
                t.getId(), t.getKey(), t.getTitle(), t.getDescription(),
                t.getRequester().getId(), t.getRequester().getName(),
                t.getAssignee() == null ? null : t.getAssignee().getId(),
                t.getAssignee() == null ? null : t.getAssignee().getName(),
                t.getIssue() == null ? null : t.getIssue().getId(),
                t.getIssue() == null ? null : t.getIssue().getKey(),
                t.getCategory(), t.getPriority().name(), t.getStatus().name(),
                t.getSlaMinutes(), t.getDueAt(), t.getResolvedAt(), t.getCreatedAt(), t.getUpdatedAt(), breached,
                comments.findAllByTicketIdOrderByCreatedAtAsc(t.getId()).stream()
                        .map(c -> new TicketDtos.CommentDto(c.getId(), c.getAuthor().getId(), c.getAuthor().getName(), c.getBody(), c.getCreatedAt()))
                        .toList()
        );
    }
}
