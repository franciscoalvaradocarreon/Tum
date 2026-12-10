package com.tum.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class TicketDtos {
    private TicketDtos() {}

    public record CreateTicketRequest(
            @NotBlank @Size(max=300) String title,
            @Size(max=10000) String description,
            @NotNull TicketPriority priority,
            @Size(max=80) String category
    ) {}

    public record UpdateTicketRequest(
            TicketStatus status, TicketPriority priority, UUID assigneeId,
            UUID issueId, String title, String description, String category,
            List<String> tags, java.util.Map<String, String> customFields
    ) {}

    public record SatisfactionRequest(@NotNull @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(5) Integer rating, String comment) {}

    public record CommentRequest(@NotBlank @Size(max=4000) String body) {}

    public record MergeRequest(@NotNull UUID targetId) {}

    public record BulkUpdateRequest(
            @NotNull List<UUID> ids,
            TicketStatus status,
            TicketPriority priority,
            UUID assigneeId,
            String category
    ) {}

    public record CommentDto(UUID id, UUID authorId, String authorName, String body, Instant createdAt) {}

    public record HistoryDto(UUID id, UUID actorId, String actorName, String field, String oldValue, String newValue, Instant createdAt) {}

    public record AttachmentDto(UUID id, String originalName, String contentType, long size) {}

    public record TicketDto(
            UUID id, String key, String title, String description,
            UUID requesterId, String requesterName, UUID assigneeId, String assigneeName,
            UUID issueId, String issueKey, String category,
            String priority, String status, int slaMinutes, Instant dueAt,
            Instant resolvedAt, boolean slaPaused, Instant createdAt, Instant updatedAt,
            boolean slaBreached, UUID duplicateOfId, String duplicateOfKey,
            Integer satisfactionRating, String satisfactionComment, List<String> tags,
            java.util.Map<String, String> customFields,
            List<CommentDto> comments, List<AttachmentDto> attachments, List<HistoryDto> history
    ) {}
}
