package com.tum.project;

import com.tum.auth.AuthPrincipal;
import com.tum.snapshot.Dtos.BootstrapDto;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/transitions")
public class ProjectTransitionController {

    private final ProjectTransitionService transitionService;

    public ProjectTransitionController(ProjectTransitionService transitionService) {
        this.transitionService = transitionService;
    }

    @PutMapping
    public BootstrapDto replace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody ProjectDtos.TransitionRequest request
    ) {
        return transitionService.replace(principal, projectId, request);
    }
}
