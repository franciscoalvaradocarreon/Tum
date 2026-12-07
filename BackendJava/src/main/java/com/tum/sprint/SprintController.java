package com.tum.sprint;

import com.tum.auth.AuthPrincipal;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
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
@RequestMapping("/api/sprints")
public class SprintController {

    private final SprintService sprintService;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public SprintController(
            SprintService sprintService,
            SnapshotService snapshotService,
            WorkspaceEventsService eventsService
    ) {
        this.sprintService = sprintService;
        this.snapshotService = snapshotService;
        this.eventsService = eventsService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BootstrapDto create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody SprintDtos.CreateSprintRequest request
    ) {
        sprintService.create(principal, request);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PatchMapping("/{id}")
    public BootstrapDto update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestBody SprintDtos.UpdateSprintRequest request
    ) {
        sprintService.updateTheme(principal, id, request.theme());
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        sprintService.delete(principal, id);
        eventsService.publish(principal.workspaceId());
    }

    @PostMapping("/{id}/start")
    public BootstrapDto start(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        sprintService.start(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    @PostMapping("/{id}/complete")
    public BootstrapDto complete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id
    ) {
        sprintService.complete(principal, id);
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }
}
