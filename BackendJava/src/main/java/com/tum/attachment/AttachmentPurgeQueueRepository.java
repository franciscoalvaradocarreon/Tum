package com.tum.attachment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface AttachmentPurgeQueueRepository extends JpaRepository<AttachmentPurgeQueue, UUID> {
    List<AttachmentPurgeQueue> findAllByDeletedAtBefore(Instant cutoff);
    void deleteAllByDeletedAtBefore(Instant cutoff);
}
