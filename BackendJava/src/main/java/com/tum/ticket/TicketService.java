package com.tum.ticket;

import com.tum.attachment.AttachmentStorageService;
import com.tum.attachment.MalwareScanService;
import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.chat.ChatMessage;
import com.tum.chat.ChatMessageRepository;
import com.tum.notification.EmailService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.Workspace;
import com.tum.workspace.WorkspaceMemberRepository;
import com.tum.workspace.WorkspaceRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;

@Service
public class TicketService {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final TicketRepository tickets;
    private final TicketCommentRepository comments;
    private final WorkspaceRepository workspaces;
    private final WorkspaceMemberRepository members;
    private final UserRepository users;
    private final IssueRepository issues;
    private final ChatMessageRepository chatMessages;
    private final EmailService emailService;
    private final TicketAttachmentRepository attachments;
    private final TicketHistoryRepository histories;
    private final TicketNotificationService notifications;
    private final TicketSlaCalculator sla;
    private final TicketCategoryRepository categories;
    private final AttachmentStorageService storage;
    private final MalwareScanService malwareScan;
    private final String frontendUrl;

    public TicketService(TicketRepository tickets, TicketCommentRepository comments,
                         WorkspaceRepository workspaces, WorkspaceMemberRepository members,
                         UserRepository users, IssueRepository issues,
                         ChatMessageRepository chatMessages, EmailService emailService,
                         TicketAttachmentRepository attachments, TicketHistoryRepository histories,
                         TicketNotificationService notifications, TicketSlaCalculator sla,
                         TicketCategoryRepository categories,
                         AttachmentStorageService storage, MalwareScanService malwareScan,
                         @Value("${app.frontend-url:http://127.0.0.1:5180}") String frontendUrl) {
        this.tickets = tickets; this.comments = comments; this.workspaces = workspaces;
        this.members = members; this.users = users; this.issues = issues;
        this.chatMessages = chatMessages; this.emailService = emailService;
        this.attachments = attachments; this.histories = histories; this.notifications = notifications;
        this.sla = sla; this.categories = categories;
        this.storage = storage; this.malwareScan = malwareScan;
        this.frontendUrl = frontendUrl;
    }

    @Transactional(readOnly = true)
    public List<TicketDtos.TicketDto> list(AuthPrincipal principal) {
        boolean agent = isAgent(principal);
        return tickets.findAllByWorkspaceIdOrderByCreatedAtDesc(principal.workspaceId())
                .stream()
                .filter(ticket -> visible(ticket, principal.userId(), agent))
                .map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public List<TicketDtos.TicketDto> forIssue(AuthPrincipal principal, UUID issueId) {
        boolean agent = isAgent(principal);
        return tickets.findAllByIssueIdOrderByCreatedAtDesc(issueId)
                .stream()
                .filter(t -> t.getWorkspace().getId().equals(principal.workspaceId()))
                .filter(t -> visible(t, principal.userId(), agent))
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
        ticket.setDueAt(sla.dueAt(now, ticket.getSlaMinutes()));
        ticket.setCreatedAt(now); ticket.setUpdatedAt(now);
        Ticket saved = tickets.save(ticket);
        record(saved, requester, "created", null, saved.getKey());
        return dto(saved);
    }

    @Transactional
    public TicketDtos.TicketDto update(AuthPrincipal principal, UUID id, TicketDtos.UpdateTicketRequest request) {
        Ticket ticket = find(principal, id);
        User actor = user(principal.userId());
        TicketStatus oldStatus = ticket.getStatus();
        TicketPriority oldPriority = ticket.getPriority();
        if (request.title() != null && !request.title().isBlank()) {
            recordIfChanged(ticket, actor, "title", ticket.getTitle(), request.title().trim());
            ticket.setTitle(request.title().trim());
        }
        if (request.description() != null) {
            recordIfChanged(ticket, actor, "description", ticket.getDescription(), request.description().trim());
            ticket.setDescription(request.description().trim());
        }
        if (request.category() != null && !request.category().isBlank()) {
            String categoryName = request.category().trim();
            TicketCategory category = categories.findAllByWorkspaceIdAndActiveTrueOrderByNameAsc(principal.workspaceId())
                    .stream().filter(item -> item.getName().equalsIgnoreCase(categoryName)).findFirst().orElse(null);
            recordIfChanged(ticket, actor, "category", ticket.getCategory(), category == null ? categoryName : category.getName());
            ticket.setCategory(category == null ? categoryName : category.getName());
            ticket.setCategoryRef(category);
            if (category != null && category.getSlaMinutes() != null) {
                ticket.setSlaMinutes(category.getSlaMinutes());
                if (ticket.getSlaPausedAt() == null) ticket.setDueAt(sla.dueAt(ticket.getCreatedAt(), ticket.getSlaMinutes()));
            }
        }
        if (request.priority() != null) {
            recordIfChanged(ticket, actor, "priority", ticket.getPriority().name(), request.priority().name());
            ticket.setPriority(request.priority());
            ticket.setSlaMinutes(slaMinutes(request.priority()));
            if (ticket.getSlaPausedAt() == null) {
                ticket.setDueAt(sla.dueAt(ticket.getCreatedAt(), ticket.getSlaMinutes()));
            }
        }
        if (request.assigneeId() != null) {
            User nextAssignee = user(request.assigneeId());
            User previousAssignee = ticket.getAssignee();
            boolean changed = previousAssignee == null || !previousAssignee.getId().equals(nextAssignee.getId());
            recordIfChanged(ticket, actor, "assignee", previousAssignee == null ? null : previousAssignee.getName(), nextAssignee.getName());
            ticket.setAssignee(nextAssignee);
            if (changed) notifyAssignment(ticket, actor, nextAssignee);
        }
        if (request.issueId() != null) {
            Issue issue = issues.findInWorkspace(request.issueId(), principal.workspaceId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
            recordIfChanged(ticket, actor, "issue", ticket.getIssue() == null ? null : ticket.getIssue().getKey(), issue.getKey());
            ticket.setIssue(issue);
        }
        if (request.tags() != null) {
            String value = request.tags().stream().map(String::trim).filter(tag -> !tag.isBlank()).distinct().collect(java.util.stream.Collectors.joining(","));
            recordIfChanged(ticket, actor, "tags", ticket.getTags(), value);
            ticket.setTags(value.isBlank() ? null : value);
        }
        if (request.customFields() != null) {
            try {
                ticket.setCustomFields(JSON.writeValueAsString(request.customFields()));
            } catch (com.fasterxml.jackson.core.JsonProcessingException error) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Los campos personalizados no son válidos.");
            }
        }
        if (request.status() != null) {
            recordIfChanged(ticket, actor, "status", ticket.getStatus().name(), request.status().name());
            TicketStatus nextStatus = request.status();
            Instant now = Instant.now();
            if (ticket.getStatus() == TicketStatus.en_espera && nextStatus != TicketStatus.en_espera) {
                if (ticket.getSlaPausedAt() != null) {
                    ticket.setDueAt(sla.addPause(ticket.getDueAt(), ticket.getSlaPausedAt(), now));
                    ticket.setSlaPausedMinutes(ticket.getSlaPausedMinutes()
                            + (int) Duration.between(ticket.getSlaPausedAt(), now).toMinutes());
                    ticket.setSlaPausedAt(null);
                }
            }
            ticket.setStatus(nextStatus);
            if (nextStatus == TicketStatus.en_espera && ticket.getSlaPausedAt() == null) {
                ticket.setSlaPausedAt(now);
            }
            ticket.setResolvedAt(nextStatus == TicketStatus.resuelto || nextStatus == TicketStatus.cerrado ? now : null);
        }
        if (oldStatus != ticket.getStatus()) {
            boolean reopened = (oldStatus == TicketStatus.resuelto || oldStatus == TicketStatus.cerrado)
                    && ticket.getStatus() != TicketStatus.resuelto && ticket.getStatus() != TicketStatus.cerrado;
            notifications.notify(ticket, actor, reopened ? "Ticket reabierto" : "Estado actualizado",
                    (reopened ? "Se reabrió el ticket " : "El ticket ") + ticket.getKey()
                            + " cambió de " + oldStatus.name() + " a " + ticket.getStatus().name());
        }
        if (oldPriority != ticket.getPriority()) {
            notifications.notify(ticket, actor, "Prioridad actualizada",
                    "La prioridad del ticket " + ticket.getKey() + " cambió de "
                            + oldPriority.name() + " a " + ticket.getPriority().name());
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
        record(ticket, comment.getAuthor(), "comment", null, body.trim());
        notifications.notify(ticket, comment.getAuthor(), "Nuevo comentario",
                comment.getAuthor().getName() + " comentó en " + ticket.getKey() + ": " + body.trim());
        return dto(ticket);
    }

    private void notifyAssignment(Ticket ticket, User actor, User assignee) {
        if (assignee.getId().equals(actor.getId())) return;
        String message = actor.getName() + " te asignó el ticket " + ticket.getKey() + ": " + ticket.getTitle();
        ChatMessage chat = new ChatMessage();
        chat.setWorkspace(ticket.getWorkspace());
        chat.setSender(actor);
        chat.setRecipient(assignee);
        chat.setBody(message);
        chat.setCreatedAt(Instant.now());
        chatMessages.save(chat);
        emailService.send(
                assignee.getEmail(),
                "Tum: te asignaron " + ticket.getKey(),
                "Hola " + assignee.getName() + ",\n\n" + message + "\n\n"
                        + "Prioridad: " + ticket.getPriority().name() + "\n"
                        + "Solicitante: " + ticket.getRequester().getName() + "\n\n"
                        + "Abrir Tum: " + frontendUrl + "\n\n"
                        + "Puedes desactivar estas alertas en Tum, Preferencias de correo."
        );
    }

    @Transactional
    public TicketDtos.AttachmentDto upload(AuthPrincipal principal, UUID ticketId, MultipartFile file) {
        Ticket ticket = find(principal, ticketId);
        try {
            malwareScan.scan(file.getInputStream(), file.getOriginalFilename());
        } catch (java.io.IOException error) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No se pudo leer el archivo.");
        }
        AttachmentStorageService.StoredFile stored = storage.store(file, principal.workspaceId(), ticketId);
        TicketAttachment attachment = new TicketAttachment();
        attachment.setTicket(ticket);
        attachment.setUploadedBy(user(principal.userId()));
        attachment.setOriginalName(stored.originalName());
        attachment.setContentType(stored.contentType());
        attachment.setSizeBytes(stored.size());
        attachment.setStorageKey(stored.storageKey());
        attachment.setCreatedAt(Instant.now());
        TicketAttachment saved = attachments.save(attachment);
        ticket.setUpdatedAt(Instant.now());
        record(ticket, user(principal.userId()), "attachment", null, saved.getOriginalName());
        return new TicketDtos.AttachmentDto(saved.getId(), saved.getOriginalName(), saved.getContentType(), saved.getSizeBytes());
    }

    @Transactional(readOnly = true)
    public Download download(AuthPrincipal principal, UUID attachmentId) {
        TicketAttachment attachment = attachments.findById(attachmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El archivo no existe."));
        if (!visible(attachment.getTicket(), principal.userId(), isAgent(principal))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El archivo no existe.");
        }
        return new Download(attachment, storage.resolve(attachment.getStorageKey()));
    }

    public record Download(TicketAttachment attachment, Path path) {}

    private void recordIfChanged(Ticket ticket, User actor, String field, String oldValue, String newValue) {
        if (!Objects.equals(oldValue, newValue)) record(ticket, actor, field, oldValue, newValue);
    }

    private void record(Ticket ticket, User actor, String field, String oldValue, String newValue) {
        TicketHistory history = new TicketHistory();
        history.setTicket(ticket); history.setActor(actor); history.setField(field);
        history.setOldValue(oldValue); history.setNewValue(newValue); history.setCreatedAt(Instant.now());
        histories.save(history);
    }

    @Transactional
    public int bulkUpdate(AuthPrincipal principal, TicketDtos.BulkUpdateRequest request) {
        int updated = 0;
        for (UUID id : request.ids()) {
            try {
                update(principal, id, new TicketDtos.UpdateTicketRequest(
                        request.status(), request.priority(), request.assigneeId(),
                        null, null, null, request.category(), null, null));
                updated++;
            } catch (ApiException ignored) {
                // Tickets fuera del alcance del usuario se omiten.
            }
        }
        return updated;
    }

    @Transactional
    public TicketDtos.TicketDto merge(AuthPrincipal principal, UUID id, UUID targetId) {
        Ticket source = find(principal, id);
        Ticket target = find(principal, targetId);
        if (source.getId().equals(target.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No puedes fusionar un ticket consigo mismo.");
        }
        if (target.getDuplicateOf() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El ticket destino ya es un duplicado.");
        }
        User actor = user(principal.userId());
        for (TicketComment original : comments.findAllByTicketIdOrderByCreatedAtAsc(source.getId())) {
            TicketComment copy = new TicketComment();
            copy.setTicket(target);
            copy.setAuthor(original.getAuthor());
            copy.setBody("[Fusionado de " + source.getKey() + "] " + original.getBody());
            copy.setCreatedAt(original.getCreatedAt());
            comments.save(copy);
        }
        record(target, actor, "merged", source.getKey(), target.getKey());
        source.setDuplicateOf(target);
        source.setStatus(TicketStatus.cerrado);
        source.setResolvedAt(Instant.now());
        source.setUpdatedAt(Instant.now());
        record(source, actor, "duplicate", null, target.getKey());
        return dto(target);
    }

    private List<String> splitTags(String tags) {
        return tags == null || tags.isBlank() ? List.of() : Arrays.stream(tags.split(",")).map(String::trim).filter(tag -> !tag.isBlank()).toList();
    }

    private Map<String, String> parseMap(String value) {
        if (value == null || value.isBlank()) return Map.of();
        try {
            return JSON.readValue(value, new com.fasterxml.jackson.core.type.TypeReference<Map<String, String>>() {});
        } catch (Exception error) {
            return Map.of();
        }
    }

    @Transactional
    public TicketDtos.TicketDto rateSatisfaction(AuthPrincipal principal, UUID id, TicketDtos.SatisfactionRequest request) {
        Ticket ticket = find(principal, id);
        if (!ticket.getRequester().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien creó el ticket puede calificar.");
        }
        if (ticket.getStatus() != TicketStatus.resuelto && ticket.getStatus() != TicketStatus.cerrado) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Solo se puede calificar un ticket resuelto o cerrado.");
        }
        if (ticket.getSatisfactionRating() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "Este ticket ya fue calificado.");
        }
        ticket.setSatisfactionRating(request.rating());
        ticket.setSatisfactionComment(request.comment() == null ? null : request.comment().trim());
        ticket.setSatisfactionAt(Instant.now());
        record(ticket, user(principal.userId()), "satisfaction", null, String.valueOf(request.rating()));
        return dto(ticket);
    }

    @Transactional(readOnly = true)
    public ReportDto report(AuthPrincipal principal) {
        boolean agent = isAgent(principal);
        List<Ticket> all = tickets.findAllByWorkspaceIdOrderByCreatedAtDesc(principal.workspaceId()).stream()
                .filter(ticket -> visible(ticket, principal.userId(), agent)).toList();
        long open = all.stream().filter(ticket -> ticket.getStatus() != TicketStatus.resuelto && ticket.getStatus() != TicketStatus.cerrado).count();
        long overdue = all.stream().filter(ticket -> ticket.getDueAt().isBefore(Instant.now()) && ticket.getResolvedAt() == null).count();
        long resolved = all.stream().filter(ticket -> ticket.getResolvedAt() != null).count();
        long compliant = all.stream().filter(ticket -> ticket.getResolvedAt() != null && !ticket.getResolvedAt().isAfter(ticket.getDueAt())).count();
        double sla = resolved == 0 ? 100 : Math.round(compliant * 1000.0 / resolved) / 10.0;
        double averageMinutes = all.stream().filter(ticket -> ticket.getResolvedAt() != null)
                .mapToLong(ticket -> java.time.Duration.between(ticket.getCreatedAt(), ticket.getResolvedAt()).toMinutes())
                .average().orElse(0);
        int satisfactionCount = (int) all.stream().filter(ticket -> ticket.getSatisfactionRating() != null).count();
        double satisfactionAverage = all.stream().filter(ticket -> ticket.getSatisfactionRating() != null)
                .mapToInt(Ticket::getSatisfactionRating).average().orElse(0);
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (TicketStatus status : TicketStatus.values()) byStatus.put(status.name(), all.stream().filter(ticket -> ticket.getStatus() == status).count());
        Map<String, Long> byPriority = new LinkedHashMap<>();
        for (TicketPriority priority : TicketPriority.values()) byPriority.put(priority.name(), all.stream().filter(ticket -> ticket.getPriority() == priority).count());
        Map<String, Long> byCategory = new LinkedHashMap<>();
        all.forEach(ticket -> byCategory.merge(ticket.getCategory(), 1L, Long::sum));
        return new ReportDto(all.size(), open, overdue, resolved, sla, Math.round(averageMinutes * 10.0) / 10.0,
                satisfactionCount, Math.round(satisfactionAverage * 10.0) / 10.0, byStatus, byPriority, byCategory);
    }

    public record ReportDto(int total, long open, long overdue, long resolved, double slaCompliance,
                            double averageResolutionMinutes, int satisfactionCount, double satisfactionAverage,
                            Map<String, Long> byStatus, Map<String, Long> byPriority, Map<String, Long> byCategory) {}

    private Ticket find(AuthPrincipal principal, UUID id) {
        Ticket ticket = tickets.findByIdAndWorkspaceId(id, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El ticket no existe."));
        if (!visible(ticket, principal.userId(), isAgent(principal))) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El ticket no existe.");
        }
        return ticket;
    }

    private boolean visible(Ticket ticket, UUID userId, boolean agent) {
        return agent || ticket.getRequester().getId().equals(userId)
                || (ticket.getAssignee() != null && ticket.getAssignee().getId().equals(userId));
    }

    private boolean isAgent(AuthPrincipal principal) {
        return members.findByWorkspaceIdAndUserId(principal.workspaceId(), principal.userId())
                .map(member -> member.isSupportAgent())
                .orElse(false);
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
                t.getSlaMinutes(), t.getDueAt(), t.getResolvedAt(), t.getSlaPausedAt() != null,
                t.getCreatedAt(), t.getUpdatedAt(), breached,
                t.getDuplicateOf() == null ? null : t.getDuplicateOf().getId(),
                t.getDuplicateOf() == null ? null : t.getDuplicateOf().getKey(),
                t.getSatisfactionRating(), t.getSatisfactionComment(), splitTags(t.getTags()), parseMap(t.getCustomFields()),
                comments.findAllByTicketIdOrderByCreatedAtAsc(t.getId()).stream()
                        .map(c -> new TicketDtos.CommentDto(c.getId(), c.getAuthor().getId(), c.getAuthor().getName(), c.getBody(), c.getCreatedAt()))
                        .toList(),
                attachments.findAllByTicketIdOrderByCreatedAtAsc(t.getId()).stream()
                        .map(a -> new TicketDtos.AttachmentDto(a.getId(), a.getOriginalName(), a.getContentType(), a.getSizeBytes()))
                        .toList(),
                histories.findAllByTicketIdOrderByCreatedAtAsc(t.getId()).stream()
                        .map(h -> new TicketDtos.HistoryDto(h.getId(), h.getActor() == null ? null : h.getActor().getId(),
                                h.getActor() == null ? "Sistema" : h.getActor().getName(), h.getField(),
                                h.getOldValue(), h.getNewValue(), h.getCreatedAt()))
                        .toList()
        );
    }
}
