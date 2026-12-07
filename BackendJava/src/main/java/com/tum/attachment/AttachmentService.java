package com.tum.attachment;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.issue.Comment;
import com.tum.issue.CommentRepository;
import com.tum.issue.Issue;
import com.tum.issue.IssueRepository;
import com.tum.project.ProjectAccessService;
import com.tum.project.ProjectRole;
import com.tum.user.User;
import com.tum.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class AttachmentService {

    private final AttachmentRepository attachmentRepository;
    private final IssueRepository issueRepository;
    private final CommentRepository commentRepository;
    private final UserRepository userRepository;
    private final ProjectAccessService projectAccess;
    private final AttachmentStorageService storage;
    private final MalwareScanService malwareScan;
    private final AttachmentPurgeQueueRepository purgeQueue;

    public AttachmentService(
            AttachmentRepository attachmentRepository,
            IssueRepository issueRepository,
            CommentRepository commentRepository,
            UserRepository userRepository,
            ProjectAccessService projectAccess,
            AttachmentStorageService storage,
            MalwareScanService malwareScan,
            AttachmentPurgeQueueRepository purgeQueue
    ) {
        this.attachmentRepository = attachmentRepository;
        this.issueRepository = issueRepository;
        this.commentRepository = commentRepository;
        this.userRepository = userRepository;
        this.projectAccess = projectAccess;
        this.storage = storage;
        this.malwareScan = malwareScan;
        this.purgeQueue = purgeQueue;
    }

    @Transactional
    public AttachmentDtos.AttachmentDto upload(
            AuthPrincipal principal,
            UUID issueId,
            UUID commentId,
            MultipartFile file
    ) {
        Issue issue = issue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());

        Comment comment = null;
        if (commentId != null) {
            comment = commentRepository.findById(commentId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El comentario no existe."));
            if (!comment.getIssue().getId().equals(issueId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "El comentario no pertenece a la tarea.");
            }
        }

        User uploader = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tu cuenta no existe."));
        try {
            malwareScan.scan(file.getInputStream(), file.getOriginalFilename());
        } catch (java.io.IOException error) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No se pudo leer el archivo.");
        }
        AttachmentStorageService.StoredFile stored = storage.store(file, principal.workspaceId(), issueId);

        Attachment attachment = new Attachment();
        attachment.setWorkspace(issue.getProject().getWorkspace());
        attachment.setIssue(issue);
        attachment.setComment(comment);
        attachment.setUploadedBy(uploader);
        attachment.setOriginalName(stored.originalName());
        attachment.setContentType(stored.contentType());
        attachment.setSizeBytes(stored.size());
        attachment.setStorageKey(stored.storageKey());
        attachment.setCreatedAt(Instant.now());
        try {
            return toDto(attachmentRepository.save(attachment));
        } catch (RuntimeException error) {
            storage.delete(stored.storageKey());
            throw error;
        }
    }

    @Transactional(readOnly = true)
    public List<AttachmentDtos.AttachmentDto> list(AuthPrincipal principal, UUID issueId) {
        Issue issue = issue(principal, issueId);
        projectAccess.requireEditor(issue.getProject().getId(), principal.userId());
        return attachmentRepository.findAllByIssueIdAndDeletedAtIsNullOrderByCreatedAtAsc(issueId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public AttachmentFile download(AuthPrincipal principal, UUID attachmentId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El adjunto no existe."));
        if (attachment.getDeletedAt() != null || !attachment.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El adjunto no existe.");
        }
        projectAccess.requireEditor(attachment.getIssue().getProject().getId(), principal.userId());
        Path path = storage.resolve(attachment.getStorageKey());
        return new AttachmentFile(attachment, path);
    }

    @Transactional
    public void delete(AuthPrincipal principal, UUID attachmentId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El adjunto no existe."));
        if (attachment.getDeletedAt() != null || !attachment.getWorkspace().getId().equals(principal.workspaceId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El adjunto no existe.");
        }
        projectAccess.requireEditor(attachment.getIssue().getProject().getId(), principal.userId());
        boolean isUploader = attachment.getUploadedBy().getId().equals(principal.userId());
        boolean isManager = projectAccess.role(attachment.getIssue().getProject().getId(), principal.userId())
                == ProjectRole.manager;
        if (!isUploader && !isManager) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Solo quien subió el archivo o un manager puede eliminarlo.");
        }
        attachment.setDeletedAt(Instant.now());
    }

    @Transactional
    public void deleteForComment(UUID commentId) {
        List<Attachment> attachments = attachmentRepository.findAllByCommentId(commentId);
        Instant now = Instant.now();
        attachments.forEach(attachment -> {
            attachment.setDeletedAt(now);
            // El comentario se elimina físicamente; el adjunto queda en papelera sin FK viva.
            attachment.setComment(null);
        });
    }

    @Transactional
    public void deleteForIssue(UUID issueId) {
        Instant now = Instant.now();
        for (Attachment attachment : attachmentRepository.findAllByIssueId(issueId)) {
            AttachmentPurgeQueue item = new AttachmentPurgeQueue();
            item.setStorageKey(attachment.getStorageKey());
            item.setDeletedAt(now);
            purgeQueue.save(item);
            attachmentRepository.delete(attachment);
        }
    }

    private Issue issue(AuthPrincipal principal, UUID issueId) {
        return issueRepository.findInWorkspace(issueId, principal.workspaceId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "La tarea no existe."));
    }

    private AttachmentDtos.AttachmentDto toDto(Attachment attachment) {
        return new AttachmentDtos.AttachmentDto(
                attachment.getId(),
                attachment.getIssue().getId(),
                attachment.getComment() == null ? null : attachment.getComment().getId(),
                attachment.getUploadedBy().getId(),
                attachment.getUploadedBy().getName(),
                attachment.getOriginalName(),
                attachment.getContentType(),
                attachment.getSizeBytes(),
                attachment.getCreatedAt()
        );
    }

    public record AttachmentFile(Attachment attachment, Path path) {
    }
}
