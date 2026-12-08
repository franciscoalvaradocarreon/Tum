package com.tum.chat;

import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ChatDtos {

    private ChatDtos() {
    }

    public record SendMessageRequest(
            UUID recipientId,
            @Size(max = 2000, message = "El mensaje es demasiado largo.")
            String body
    ) {
    }

    public record AttachmentDto(
            UUID id,
            String originalName,
            String contentType,
            long size
    ) {
    }

    public record MarkReadRequest(UUID peerId) {
    }

    public record UnreadDto(long total, long general, Map<UUID, Long> direct) {
    }

    public record ChatMessageDto(
            UUID id,
            UUID senderId,
            String senderName,
            String senderInitials,
            String senderTone,
            UUID recipientId,
            String body,
            Instant createdAt,
            List<AttachmentDto> attachments
    ) {
    }
}
