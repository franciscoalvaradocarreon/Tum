package com.tum.chat;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final ChatService service;

    public ChatController(ChatService service) {
        this.service = service;
    }

    @GetMapping
    public List<ChatDtos.ChatMessageDto> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestParam(required = false) UUID withUserId
    ) {
        return service.list(principal, withUserId);
    }

    @GetMapping("/unread")
    public ChatDtos.UnreadDto unread(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.unread(principal);
    }

    @PostMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody(required = false) ChatDtos.MarkReadRequest request
    ) {
        service.markRead(principal, request == null ? null : request.peerId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChatDtos.ChatMessageDto send(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ChatDtos.SendMessageRequest request
    ) {
        return service.send(principal, request.recipientId(), request.body());
    }

    @PostMapping(value = "/messages/{messageId}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatDtos.AttachmentDto upload(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID messageId,
            @RequestPart("file") MultipartFile file
    ) {
        return service.upload(principal, messageId, file);
    }

    @GetMapping("/attachments/{attachmentId}")
    public ResponseEntity<org.springframework.core.io.Resource> download(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID attachmentId
    ) {
        ChatService.Download download = service.download(principal, attachmentId);
        if (!Files.isRegularFile(download.path())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "El archivo no está disponible.");
        }
        ChatAttachment attachment = download.attachment();
        String disposition = ContentDisposition.attachment()
                .filename(attachment.getOriginalName(), StandardCharsets.UTF_8)
                .build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.parseMediaType(attachment.getContentType()))
                .contentLength(attachment.getSizeBytes())
                .body(new FileSystemResource(download.path()));
    }
}
