package com.tum.attachment;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class AttachmentController {

    private final AttachmentService attachmentService;

    public AttachmentController(AttachmentService attachmentService) {
        this.attachmentService = attachmentService;
    }

    @PostMapping(value = "/issues/{issueId}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public AttachmentDtos.AttachmentDto upload(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId,
            @RequestParam(required = false) UUID commentId,
            @RequestPart("file") MultipartFile file
    ) {
        return attachmentService.upload(principal, issueId, commentId, file);
    }

    @GetMapping("/issues/{issueId}/attachments")
    public List<AttachmentDtos.AttachmentDto> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID issueId
    ) {
        return attachmentService.list(principal, issueId);
    }

    @GetMapping("/attachments/{attachmentId}")
    public ResponseEntity<Resource> download(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID attachmentId
    ) {
        AttachmentService.AttachmentFile file = attachmentService.download(principal, attachmentId);
        if (!Files.isRegularFile(file.path())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El archivo ya no está disponible.");
        }
        Attachment attachment = file.attachment();
        Resource resource = new FileSystemResource(file.path());
        String disposition = ContentDisposition.attachment()
                .filename(attachment.getOriginalName(), StandardCharsets.UTF_8)
                .build()
                .toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.parseMediaType(attachment.getContentType()))
                .contentLength(attachment.getSizeBytes())
                .body(resource);
    }

    @DeleteMapping("/attachments/{attachmentId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID attachmentId
    ) {
        attachmentService.delete(principal, attachmentId);
        return ResponseEntity.noContent().build();
    }
}
