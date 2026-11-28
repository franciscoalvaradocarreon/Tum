package com.tum.web;

import com.tum.auth.AuthPrincipal;
import com.tum.snapshot.Dtos.BootstrapDto;
import com.tum.snapshot.SnapshotService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class BootstrapController {

    private final SnapshotService snapshotService;

    public BootstrapController(SnapshotService snapshotService) {
        this.snapshotService = snapshotService;
    }

    @GetMapping("/bootstrap")
    public BootstrapDto bootstrap(@AuthenticationPrincipal AuthPrincipal principal) {
        return snapshotService.bootstrap(principal);
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
