package com.tum.invitation;

import com.tum.auth.AuthDtos;
import com.tum.auth.AuthPrincipal;
import com.tum.project.ProjectRole;
import com.tum.snapshot.Dtos.AuthResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api")
public class InvitationController {

    private final InvitationService invitationService;

    public InvitationController(InvitationService invitationService) {
        this.invitationService = invitationService;
    }

    @PostMapping("/projects/{projectId}/invitations")
    @ResponseStatus(HttpStatus.CREATED)
    public InvitationService.CreatedInvitation create(
            @AuthenticationPrincipal AuthPrincipal principal,
            @PathVariable UUID projectId,
            @Valid @RequestBody CreateInvitationRequest request
    ) {
        return invitationService.create(principal, projectId, request.email(), request.role());
    }

    @GetMapping("/invitations/{token}")
    public InvitationService.InvitationPreview preview(@PathVariable String token) {
        return invitationService.preview(token);
    }

    @PostMapping("/invitations/{token}/accept")
    public AuthResponse accept(
            @PathVariable String token,
            @Valid @RequestBody AcceptInvitationRequest request
    ) {
        return invitationService.accept(token, request.name(), request.password());
    }

    public record CreateInvitationRequest(
            @NotBlank(message = "Escribe un correo.")
            @Email(message = "El correo no es válido.")
            String email,
            ProjectRole role
    ) {
    }

    public record AcceptInvitationRequest(String name, String password) {
    }
}
