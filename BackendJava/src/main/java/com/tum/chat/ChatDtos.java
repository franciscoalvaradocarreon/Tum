package com.tum.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class ChatDtos {

    private ChatDtos() {
    }

    public record SendMessageRequest(
            UUID recipientId,
            @NotBlank(message = "Escribe un mensaje.")
            @Size(max = 2000, message = "El mensaje es demasiado largo.")
            String body
    ) {
    }

    public record ChatMessageDto(
            UUID id,
            UUID senderId,
            String senderName,
            String senderInitials,
            String senderTone,
            UUID recipientId,
            String body,
            Instant createdAt
    ) {
    }
}
