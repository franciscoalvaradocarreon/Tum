package com.tum.planning;

import com.tum.auth.AuthPrincipal;
import com.tum.events.WorkspaceEventsService;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class PlanningController {
    private final PlanningService service;
    private final SnapshotService snapshotService;
    private final WorkspaceEventsService eventsService;

    public PlanningController(PlanningService service, SnapshotService snapshotService, WorkspaceEventsService eventsService) {
        this.service = service; this.snapshotService = snapshotService; this.eventsService = eventsService;
    }

    @PostMapping("/{id}/plan")
    public BootstrapDto plan(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID id,
            @RequestBody PlanRequest request
    ) {
        service.plan(principal, id, request.mode());
        BootstrapDto data = snapshotService.bootstrap(principal);
        eventsService.publish(principal.workspaceId());
        return data;
    }

    public record PlanRequest(String mode) {}
}
