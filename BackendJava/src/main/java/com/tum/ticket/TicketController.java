package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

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

    @PatchMapping("/{id}")
    public TicketDtos.TicketDto update(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @RequestBody TicketDtos.UpdateTicketRequest request) {
        return service.update(principal, id, request);
    }

    @PostMapping("/{id}/comments")
    public TicketDtos.TicketDto comment(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id, @Valid @RequestBody TicketDtos.CommentRequest request) {
        return service.comment(principal, id, request.body());
    }
}
