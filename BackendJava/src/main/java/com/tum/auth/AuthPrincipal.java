package com.tum.auth;

import java.util.Set;
import java.util.UUID;

public record AuthPrincipal(
        UUID userId,
        UUID workspaceId,
        String email,
        String name,
        UUID serviceTokenId,
        Set<String> scopes
) {
    public AuthPrincipal(UUID userId, UUID workspaceId, String email, String name) {
        this(userId, workspaceId, email, name, null, Set.of());
    }

    public AuthPrincipal {
        scopes = scopes == null ? Set.of() : Set.copyOf(scopes);
    }

    public boolean isService() {
        return serviceTokenId != null;
    }

    public boolean hasScope(String scope) {
        return scopes.contains(scope);
    }
}
