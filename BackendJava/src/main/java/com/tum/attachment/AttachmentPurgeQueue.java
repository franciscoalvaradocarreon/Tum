package com.tum.attachment;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "attachment_purge_queue")
@Getter
@Setter
@NoArgsConstructor
public class AttachmentPurgeQueue {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "storage_key", nullable = false, length = 255)
    private String storageKey;

    @Column(name = "deleted_at", nullable = false)
    private Instant deletedAt;
}
