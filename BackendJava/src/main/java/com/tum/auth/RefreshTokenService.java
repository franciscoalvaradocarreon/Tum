package com.tum.auth;

import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

@Service
public class RefreshTokenService {

    private final RefreshTokenRepository repository;
    private final Duration ttl;

    public RefreshTokenService(
            RefreshTokenRepository repository,
            @Value("${app.refresh-token.ttl-days:30}") long ttlDays
    ) {
        this.repository = repository;
        this.ttl = Duration.ofDays(ttlDays);
    }

    @Transactional
    public String issue(User user) {
        String raw = SecureTokens.random();
        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setTokenHash(SecureTokens.hash(raw));
        token.setCreatedAt(Instant.now());
        token.setExpiresAt(Instant.now().plus(ttl));
        repository.save(token);
        return raw;
    }

    @Transactional
    public Rotated rotate(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "La sesión expiró. Vuelve a entrar.");
        }
        RefreshToken stored = repository.findByTokenHash(SecureTokens.hash(raw))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "La sesión expiró. Vuelve a entrar."));
        if (stored.getRevokedAt() != null || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "La sesión expiró. Vuelve a entrar.");
        }

        stored.setRevokedAt(Instant.now());
        repository.save(stored);
        return new Rotated(stored.getUser(), issue(stored.getUser()));
    }

    @Transactional
    public void revokeAll(User user) {
        List<RefreshToken> active = repository.findAllByUserIdAndRevokedAtIsNull(user.getId());
        Instant now = Instant.now();
        active.forEach(token -> token.setRevokedAt(now));
        repository.saveAll(active);
    }

    public record Rotated(User user, String token) {
    }
}
