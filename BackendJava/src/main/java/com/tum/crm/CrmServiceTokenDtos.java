package com.tum.crm;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CrmServiceTokenDtos {

    private CrmServiceTokenDtos() {
    }

    public record CreateServiceTokenRequest(
            @NotBlank(message = "Escribe un nombre para el token.")
            @Size(max = 120, message = "El nombre del token es demasiado largo.")
            String name,
            @NotEmpty(message = "Elige al menos un permiso para el token.")
            List<String> scopes
    ) {
    }

    public record ServiceTokenDto(
            UUID id,
            String name,
            List<String> scopes,
            boolean active,
            Instant createdAt,
            Instant expiresAt,
            Instant lastUsedAt,
            Instant revokedAt
    ) {
    }

    public record CreatedServiceTokenDto(
            String token,
            ServiceTokenDto serviceToken
    ) {
    }
}
