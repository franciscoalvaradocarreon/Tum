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
@RequestMapping("/api/projects/{projectId}")
public class ProjectPlanningController {

    private final ProjectPlanningService planningService;

    public ProjectPlanningController(ProjectPlanningService planningService) {
        this.planningService = planningService;
    }

    @PostMapping("/versions")
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto createVersion(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.VersionRequest request
    ) {
        return planningService.createVersion(principal, projectId, request);
    }

    @PatchMapping("/versions/{versionId}")
    public BootstrapDto updateVersion(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID versionId,
            @Valid @RequestBody ProjectDtos.VersionRequest request
    ) {
        return planningService.updateVersion(principal, projectId, versionId, request);
    }

    @DeleteMapping("/versions/{versionId}")
    public BootstrapDto deleteVersion(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID versionId
    ) {
        return planningService.deleteVersion(principal, projectId, versionId);
    }

    @PostMapping("/components")
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto createComponent(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.ComponentRequest request
    ) {
        return planningService.createComponent(principal, projectId, request);
    }

    @PatchMapping("/components/{componentId}")
    public BootstrapDto updateComponent(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID componentId,
            @Valid @RequestBody ProjectDtos.ComponentRequest request
    ) {
        return planningService.updateComponent(principal, projectId, componentId, request);
    }

    @DeleteMapping("/components/{componentId}")
    public BootstrapDto deleteComponent(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @PathVariable UUID componentId
    ) {
        return planningService.deleteComponent(principal, projectId, componentId);
    }
}
