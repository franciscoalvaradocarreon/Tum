package com.tum.attachment;

import java.time.Instant;
import java.util.UUID;

public final class AttachmentDtos {

    private AttachmentDtos() {
    }

    public record AttachmentDto(
            UUID id,
            UUID issueId,
            UUID commentId,
            UUID uploadedById,
            String uploadedByName,
            String name,
            String contentType,
            long size,
            Instant createdAt
    ) {
    }
}
