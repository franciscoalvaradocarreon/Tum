package com.tum.workspace;

import com.tum.auth.AuthPrincipal;
import com.tum.auth.AuthService;
import com.tum.auth.AuthDtos;
import com.tum.snapshot.Dtos.AuthResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class WorkspaceSwitchController {

    private final AuthService authService;

    public WorkspaceSwitchController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/switch-workspace")
    public AuthResponse switchWorkspace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody Map<String, String> body
    ) {
        return authService.switchWorkspace(principal, UUID.fromString(body.get("workspaceId")));
    }

    @PostMapping("/workspaces")
    public AuthResponse createWorkspace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody Map<String, String> body
    ) {
        return authService.createWorkspace(principal, body.getOrDefault("name", ""));
    }
}
