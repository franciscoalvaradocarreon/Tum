package com.tum.retention;

import com.tum.attachment.Attachment;
import com.tum.attachment.AttachmentPurgeQueue;
import com.tum.attachment.AttachmentPurgeQueueRepository;
import com.tum.attachment.AttachmentRepository;
import com.tum.attachment.AttachmentStorageService;
import com.tum.chat.ChatAttachment;
import com.tum.chat.ChatAttachmentRepository;
import com.tum.chat.ChatMessage;
import com.tum.chat.ChatMessageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Retención:
 * - adjuntos de chat: 90 días + 30 de papelera;
 * - mensajes de chat: 180 días + 30 de papelera;
 * - adjuntos de tareas: mientras exista la tarea; al borrar la tarea, 30 días de papelera.
 */
@Service
public class RetentionService {

    private static final Logger log = LoggerFactory.getLogger(RetentionService.class);

    private final ChatMessageRepository messages;
    private final ChatAttachmentRepository chatAttachments;
    private final AttachmentRepository taskAttachments;
    private final AttachmentPurgeQueueRepository purgeQueue;
    private final AttachmentStorageService storage;

    public RetentionService(
            ChatMessageRepository messages,
            ChatAttachmentRepository chatAttachments,
            AttachmentRepository taskAttachments,
            AttachmentPurgeQueueRepository purgeQueue,
            AttachmentStorageService storage
    ) {
        this.messages = messages;
        this.chatAttachments = chatAttachments;
        this.taskAttachments = taskAttachments;
        this.purgeQueue = purgeQueue;
        this.storage = storage;
    }

    @Scheduled(cron = "0 30 3 * * *", zone = "America/Mexico_City")
    @Transactional
    public void run() {
        Instant now = Instant.now();
        Instant chatAttachmentCutoff = now.minus(90, ChronoUnit.DAYS);
        Instant chatMessageCutoff = now.minus(180, ChronoUnit.DAYS);
        Instant purgeCutoff = now.minus(30, ChronoUnit.DAYS);

        List<ChatAttachment> oldAttachments = chatAttachments.findAllByCreatedAtBeforeAndDeletedAtIsNull(chatAttachmentCutoff);
        oldAttachments.forEach(item -> item.setDeletedAt(now));

        List<ChatMessage> oldMessages = messages.findAllByCreatedAtBeforeAndDeletedAtIsNull(chatMessageCutoff);
        for (ChatMessage message : oldMessages) {
            message.setDeletedAt(now);
            chatAttachments.findAllByMessageIdAndDeletedAtIsNullOrderByCreatedAtAsc(message.getId())
                    .forEach(item -> item.setDeletedAt(now));
        }

        for (ChatAttachment item : chatAttachments.findAllByDeletedAtBefore(purgeCutoff)) {
            storage.delete(item.getStorageKey());
            chatAttachments.delete(item);
        }

        for (ChatMessage message : messages.findAllByDeletedAtBefore(purgeCutoff)) {
            for (ChatAttachment item : chatAttachments.findAllByMessageId(message.getId())) {
                storage.delete(item.getStorageKey());
                chatAttachments.delete(item);
            }
            messages.delete(message);
        }

        for (Attachment item : taskAttachments.findAllByDeletedAtBefore(purgeCutoff)) {
            storage.delete(item.getStorageKey());
            taskAttachments.delete(item);
        }

        for (AttachmentPurgeQueue item : purgeQueue.findAllByDeletedAtBefore(purgeCutoff)) {
            storage.delete(item.getStorageKey());
            purgeQueue.delete(item);
        }

        log.info(
                "Retención ejecutada: adjuntos_chat={}, mensajes={}, papelera={}",
                oldAttachments.size(), oldMessages.size(), purgeQueue.count()
        );
    }
}
