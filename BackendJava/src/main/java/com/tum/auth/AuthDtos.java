package com.tum.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank(message = "Escribe tu nombre.")
            @Size(max = 120, message = "El nombre es demasiado largo.")
            String name,

            @NotBlank(message = "Escribe tu correo.")
            @Email(message = "Escribe un correo válido.")
            @Size(max = 255, message = "El correo es demasiado largo.")
            String email,

            @NotBlank(message = "Escribe una contraseña.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.")
            String password
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Escribe tu correo.")
            @Email(message = "Escribe un correo válido.")
            String email,

            @NotBlank(message = "Escribe tu contraseña.")
            String password
    ) {
    }

    public record ForgotPasswordRequest(
            @NotBlank(message = "Escribe tu correo.")
            @Email(message = "Escribe un correo válido.")
            String email
    ) {
    }

    public record ResetPasswordRequest(
            @NotBlank(message = "El enlace no es válido.")
            String token,

            @NotBlank(message = "Escribe una contraseña.")
            @Size(min = 10, max = 72, message = "La contraseña debe tener entre 10 y 72 caracteres.")
            String password
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Escribe tu contraseña actual.")
            String currentPassword,

            @NotBlank(message = "Escribe la nueva contraseña.")
            @Size(min = 10, max = 72, message = "La contraseña debe tener entre 10 y 72 caracteres.")
            String newPassword
    ) {
    }

    public record RefreshRequest(
            @NotBlank(message = "Falta el token de sesión.")
            String refreshToken
    ) {
    }

    public record MfaLoginRequest(
            @NotBlank(message = "Falta el desafío MFA.")
            String mfaToken,

            @NotBlank(message = "Escribe el código.")
            String code
    ) {
    }
}
