package com.tum.auth;

import java.util.UUID;

public record AuthPrincipal(UUID userId, UUID workspaceId, String email, String name) {
}
