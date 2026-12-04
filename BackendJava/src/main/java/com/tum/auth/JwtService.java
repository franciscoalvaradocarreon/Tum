package com.tum.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

    private final SecretKey key;
    private final Duration ttl;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.ttl-hours:12}") long ttlHours
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.ttl = Duration.ofHours(ttlHours);
    }

    public String issue(UUID userId, UUID workspaceId, String email) {
        return issue(userId, workspaceId, email, 0);
    }

    public String issue(UUID userId, UUID workspaceId, String email, int sessionVersion) {
        Instant now = Instant.now();
        return base(userId, workspaceId, email, sessionVersion, now, ttl, null);
    }

    public String issueMfaChallenge(UUID userId, UUID workspaceId, String email, int sessionVersion) {
        Instant now = Instant.now();
        return base(userId, workspaceId, email, sessionVersion, now, Duration.ofMinutes(5), "mfa");
    }

    private String base(
            UUID userId,
            UUID workspaceId,
            String email,
            int sessionVersion,
            Instant now,
            Duration duration,
            String purpose
    ) {
        var builder = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId.toString())
                .claim("workspaceId", workspaceId.toString())
                .claim("email", email)
                .claim("ver", sessionVersion)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(duration)));
        if (purpose != null) builder.claim("purpose", purpose);
        return builder.signWith(key).compact();
    }

    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
