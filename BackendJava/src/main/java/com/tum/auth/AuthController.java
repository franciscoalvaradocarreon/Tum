package com.tum.auth;

import com.tum.common.ApiException;
import com.tum.events.WorkspaceEventsService;
import com.tum.reset.PasswordResetService;
import com.tum.snapshot.Dtos.AuthResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final WorkspaceEventsService eventsService;
    private final PasswordResetService passwordResetService;
    private final boolean exposeResetLinks;
    private final LoginAttemptService loginAttemptService;

    public AuthController(
            AuthService authService,
            WorkspaceEventsService eventsService,
            PasswordResetService passwordResetService,
            LoginAttemptService loginAttemptService,
            @org.springframework.beans.factory.annotation.Value("${app.mail.expose-links:true}") boolean exposeResetLinks
    ) {
        this.authService = authService;
        this.eventsService = eventsService;
        this.passwordResetService = passwordResetService;
        this.loginAttemptService = loginAttemptService;
        this.exposeResetLinks = exposeResetLinks;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody AuthDtos.RegisterRequest request) {
        AuthResponse response = authService.register(request);
        eventsService.publish(response.data().workspace().id());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public AuthResponse login(
            @Valid @RequestBody AuthDtos.LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = ClientIp.resolve(httpRequest);
        loginAttemptService.check(request.email(), ip);
        try {
            AuthResponse response = authService.login(request);
            if (!response.mfaRequired()) {
                loginAttemptService.success(request.email(), ip);
            }
            return response;
        } catch (ApiException error) {
            if (error.getStatus() == HttpStatus.UNAUTHORIZED) {
                loginAttemptService.failure(request.email(), ip);
            }
            throw error;
        }
    }

    @PostMapping("/mfa/login")
    public AuthResponse mfaLogin(
            @Valid @RequestBody AuthDtos.MfaLoginRequest request,
            HttpServletRequest httpRequest
    ) {
        return authService.mfaLogin(request.mfaToken(), request.code(), ClientIp.resolve(httpRequest));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@AuthenticationPrincipal AuthPrincipal principal) {
        authService.logout(principal);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody AuthDtos.RefreshRequest request) {
        return authService.refresh(request.refreshToken());
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgotPassword(@Valid @RequestBody AuthDtos.ForgotPasswordRequest request) {
        Map<String, String> response = new LinkedHashMap<>();
        response.put("message", "Si el correo existe, enviamos un enlace de recuperación.");
        passwordResetService.request(request.email()).ifPresent(link -> {
            if (exposeResetLinks) response.put("devLink", link);
        });
        return response;
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody AuthDtos.ResetPasswordRequest request) {
        passwordResetService.reset(request.token(), request.password());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthPrincipal principal,
            @Valid @RequestBody AuthDtos.ChangePasswordRequest request
    ) {
        authService.changePassword(principal, request.currentPassword(), request.newPassword());
        return ResponseEntity.noContent().build();
    }
}
