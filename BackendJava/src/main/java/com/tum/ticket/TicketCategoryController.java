package com.tum.ticket;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/ticket-categories")
public class TicketCategoryController {
    private final TicketCategoryService service;
    public TicketCategoryController(TicketCategoryService service) { this.service = service; }

    @GetMapping
    public List<TicketCategoryDtos.CategoryDto> list(@AuthenticationPrincipal AuthPrincipal principal) {
        return service.list(principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TicketCategoryDtos.CategoryDto create(@AuthenticationPrincipal AuthPrincipal principal, @Valid @RequestBody TicketCategoryDtos.CategoryRequest request) {
        return service.create(principal, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthPrincipal principal, @PathVariable UUID id) {
        service.delete(principal, id);
    }
}
