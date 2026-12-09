package com.tum.workspace;

import com.tum.auth.AuthPrincipal;
import com.tum.auth.AuthService;
import com.tum.auth.AuthDtos;
import com.tum.snapshot.Dtos.AuthResponse;
import com.tum.snapshot.Dtos.BootstrapDto;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    @PatchMapping("/workspaces/{workspaceId}")
    public BootstrapDto rename(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID workspaceId,
            @RequestBody Map<String, String> body
    ) {
        return authService.renameWorkspace(principal, workspaceId, body.getOrDefault("name", ""));
    }

    @DeleteMapping("/workspaces/{workspaceId}")
    public com.tum.snapshot.Dtos.AuthResponse delete(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID workspaceId
    ) {
        return authService.deleteWorkspace(principal, workspaceId);
    }

    @DeleteMapping("/workspaces/{workspaceId}/members/{userId}")
    public BootstrapDto removeMember(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID workspaceId,
            @PathVariable UUID userId
    ) {
        return authService.removeWorkspaceMember(principal, workspaceId, userId);
    }

    @PatchMapping("/workspaces/{workspaceId}/members/{userId}/agent")
    public BootstrapDto setAgent(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID workspaceId,
            @PathVariable UUID userId,
            @RequestBody Map<String, Boolean> body
    ) {
        return authService.setSupportAgent(principal, workspaceId, userId, Boolean.TRUE.equals(body.get("enabled")));
    }

    @PostMapping("/workspaces")
    public com.tum.snapshot.Dtos.AuthResponse createWorkspace(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody Map<String, String> body
    ) {
        return authService.createWorkspace(principal, body.getOrDefault("name", ""));
    }
}
