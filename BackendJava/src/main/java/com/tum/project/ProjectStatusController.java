package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.snapshot.Dtos.BootstrapDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/statuses")
public class ProjectStatusController {

    private final ProjectStatusService statusService;

    public ProjectStatusController(ProjectStatusService statusService) {
        this.statusService = statusService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.StatusRequest request
    ) {
        return statusService.create(principal, projectId, request);
    }

    @PatchMapping("/{statusId}")
    public BootstrapDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID statusId,
            @Valid @RequestBody ProjectDtos.StatusRequest request
    ) {
        return statusService.update(principal, projectId, statusId, request);
    }

    @PostMapping("/reorder")
    public BootstrapDto reorder(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.StatusOrderRequest request
    ) {
        return statusService.reorder(principal, projectId, request);
    }

    @DeleteMapping("/{statusId}")
    public BootstrapDto delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID statusId
    ) {
        return statusService.delete(principal, projectId, statusId);
    }
}
