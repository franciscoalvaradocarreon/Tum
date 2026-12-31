package com.tum.share;

import com.tum.auth.AuthPrincipal;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api")
public class GanttShareController {

    private final GanttShareService service;

    public GanttShareController(GanttShareService service) {
        this.service = service;
    }

    @GetMapping("/projects/{projectId}/gantt-share")
    public GanttShareDtos.LinkStatus status(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return service.status(principal, projectId);
    }

    @PostMapping("/projects/{projectId}/gantt-share")
    public GanttShareDtos.CreatedLink create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        return service.create(principal, projectId);
    }

    @DeleteMapping("/projects/{projectId}/gantt-share")
    public ResponseEntity<Void> revoke(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId
    ) {
        service.revoke(principal, projectId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/share/gantt/{token}")
    public ResponseEntity<GanttShareDtos.Snapshot> snapshot(@PathVariable String token) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.snapshot(token));
    }
}
