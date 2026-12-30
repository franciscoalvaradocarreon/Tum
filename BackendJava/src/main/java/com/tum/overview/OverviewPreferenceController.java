package com.tum.overview;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.workspace.WorkspaceMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/overview-preferences")
public class OverviewPreferenceController {

    private final OverviewPreferenceService service;
    private final WorkspaceMemberRepository members;

    public OverviewPreferenceController(
            OverviewPreferenceService service,
            WorkspaceMemberRepository members
    ) {
        this.service = service;
        this.members = members;
    }

    @GetMapping
    public OverviewPreferenceDtos.Preference get(@AuthenticationPrincipal AuthPrincipal principal) {
        requireMember(principal);
        return service.response(principal.userId(), principal.workspaceId());
    }

    @PutMapping
    public OverviewPreferenceDtos.Preference update(
            @AuthenticationPrincipal AuthPrincipal principal,
            @RequestBody OverviewPreferenceDtos.Preference request
    ) {
        requireMember(principal);
        return service.update(principal.userId(), principal.workspaceId(), request);
    }

    private void requireMember(AuthPrincipal principal) {
        if (!members.existsByWorkspaceIdAndUserId(principal.workspaceId(), principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "No perteneces a este espacio.");
        }
    }
}
