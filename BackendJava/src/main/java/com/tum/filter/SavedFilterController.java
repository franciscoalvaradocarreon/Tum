package com.tum.filter;

import com.tum.auth.AuthPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/filters")
public class SavedFilterController {

    private final SavedFilterService service;

    public SavedFilterController(SavedFilterService service) {
        this.service = service;
    }

    @GetMapping
    public List<SavedFilterService.FilterDto> list(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return service.list(principal, projectId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SavedFilterService.FilterDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody SavedFilterService.FilterRequest request
    ) {
        return service.create(principal, projectId, request);
    }

    @DeleteMapping("/{filterId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID filterId
    ) {
        service.delete(principal, projectId, filterId);
    }
}
