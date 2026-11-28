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
@RequestMapping("/api/projects/{projectId}/issue-types")
public class ProjectIssueTypeController {

    private final ProjectIssueTypeService typeService;

    public ProjectIssueTypeController(ProjectIssueTypeService typeService) {
        this.typeService = typeService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.IssueTypeRequest request
    ) {
        return typeService.create(principal, projectId, request);
    }

    @PatchMapping("/{typeId}")
    public BootstrapDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID typeId,
            @Valid @RequestBody ProjectDtos.IssueTypeRequest request
    ) {
        return typeService.update(principal, projectId, typeId, request);
    }

    @DeleteMapping("/{typeId}")
    public BootstrapDto delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID typeId
    ) {
        return typeService.delete(principal, projectId, typeId);
    }
}
