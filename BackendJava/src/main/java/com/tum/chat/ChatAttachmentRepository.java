package com.tum.chat;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ChatAttachmentRepository extends JpaRepository<ChatAttachment, UUID> {
    List<ChatAttachment> findAllByMessageIdAndDeletedAtIsNullOrderByCreatedAtAsc(UUID messageId);
    List<ChatAttachment> findAllByCreatedAtBeforeAndDeletedAtIsNull(Instant cutoff);
    List<ChatAttachment> findAllByDeletedAtBefore(Instant cutoff);
    List<ChatAttachment> findAllByMessageId(UUID messageId);
}
