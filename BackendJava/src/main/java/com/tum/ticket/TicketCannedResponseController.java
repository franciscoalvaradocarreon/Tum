package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/ticket-canned-responses")
public class TicketCannedResponseController {
    private final TicketCannedResponseService service;
    public TicketCannedResponseController(TicketCannedResponseService service) { this.service = service; }

    @GetMapping
    public List<TicketCannedResponseService.ResponseDto> list(@AuthenticationPrincipal AuthPrincipal principal) { return service.list(principal); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketCannedResponseService.ResponseDto create(@AuthenticationPrincipal AuthPrincipal principal, @RequestBody TicketCannedResponseService.ResponseRequest request) { return service.create(principal, request); }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id) { service.delete(principal, id); }
}
