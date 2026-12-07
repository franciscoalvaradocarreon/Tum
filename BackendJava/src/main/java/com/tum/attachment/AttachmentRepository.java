package com.tum.attachment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface AttachmentRepository extends JpaRepository<Attachment, UUID> {
    List<Attachment> findAllByIssueIdAndDeletedAtIsNullOrderByCreatedAtAsc(UUID issueId);
    List<Attachment> findAllByCommentId(UUID commentId);
    List<Attachment> findAllByDeletedAtBefore(Instant cutoff);
    List<Attachment> findAllByIssueId(UUID issueId);
}
