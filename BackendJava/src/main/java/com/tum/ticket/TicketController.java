package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {
    private final TicketService service;
    public TicketController(TicketService service) { this.service = service; }

    @GetMapping
    public List<TicketDtos.TicketDto> list(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.list(principal);
    }

    @GetMapping("/for-issue/{issueId}")
    public List<TicketDtos.TicketDto> forIssue(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID issueId) {
        return service.forIssue(principal, issueId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDtos.TicketDto create(@AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody TicketDtos.CreateTicketRequest request) {
        return service.create(principal, request);
    }

    @GetMapping("/reports")
    public TicketService.ReportDto report(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.report(principal);
    }

    @PostMapping("/{id}/satisfaction")
    public TicketDtos.TicketDto satisfaction(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @Valid @RequestBody TicketDtos.SatisfactionRequest request) {
        return service.rateSatisfaction(principal, id, request);
    }

    @PostMapping("/bulk")
    public java.util.Map<String, Integer> bulk(@AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody TicketDtos.BulkUpdateRequest request) {
        return java.util.Map.of("updated", service.bulkUpdate(principal, request));
    }

    @PatchMapping("/{id}")
    public TicketDtos.TicketDto update(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @RequestBody TicketDtos.UpdateTicketRequest request) {
        return service.update(principal, id, request);
    }

    @PostMapping("/{id}/merge")
    public TicketDtos.TicketDto merge(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @Valid @RequestBody TicketDtos.MergeRequest request) {
        return service.merge(principal, id, request.targetId());
    }

    @PostMapping("/{id}/comments")
    public TicketDtos.TicketDto comment(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @Valid @RequestBody TicketDtos.CommentRequest request) {
        return service.comment(principal, id, request.body());
    }
    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDtos.AttachmentDto upload(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file
    ) {
        return service.upload(principal, id, file);
    }

    @GetMapping("/attachments/{attachmentId}")
    public ResponseEntity<org.springframework.core.io.Resource> download(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID attachmentId
    ) {
        TicketService.Download download = service.download(principal, attachmentId);
        if (!Files.isRegularFile(download.path())) {
            throw new com.tum.common.ApiException(HttpStatus.NOT_FOUND, "El archivo no está disponible.");
        }
        TicketAttachment attachment = download.attachment();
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
