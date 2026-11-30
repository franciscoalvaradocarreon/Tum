package com.tum.attachment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AttachmentRepository extends JpaRepository<Attachment, UUID> {

    List<Attachment> findAllByIssueIdOrderByCreatedAtAsc(UUID issueId);

    List<Attachment> findAllByCommentId(UUID commentId);
}
