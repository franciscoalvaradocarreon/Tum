package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.snapshot.Dtos.BootstrapDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody ProjectDtos.CreateProjectRequest request
    ) {
        return projectService.create(principal, request);
    }

    @PatchMapping("/{projectId}")
    public BootstrapDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.UpdateProjectRequest request
    ) {
        return projectService.update(principal, projectId, request);
    }

    @PostMapping("/{projectId}/archive")
    public BootstrapDto archive(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return projectService.archive(principal, projectId);
    }

    @PostMapping("/{projectId}/unarchive")
    public BootstrapDto unarchive(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return projectService.unarchive(principal, projectId);
    }
}
