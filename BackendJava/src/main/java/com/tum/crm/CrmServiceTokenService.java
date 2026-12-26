package com.tum.crm;

import com.tum.auth.AuthPrincipal;
import com.tum.common.ApiException;
import com.tum.common.SecureTokens;
import com.tum.workspace.WorkspaceMemberRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gestiona credenciales de máquina con alcance limitado al CRM.
 * Los permisos efectivos nunca superan Vendedor: no administran ajustes, miembros,
 * roles, ni borran registros principales.
 */
@Service
public class CrmServiceTokenService {

    public static final String TOKEN_PREFIX = "tum_svc_";
    public static final String SCOPE_READ = "crm:read";
    public static final String SCOPE_WRITE = "crm:write";

    private static final Logger log = LoggerFactory.getLogger(CrmServiceTokenService.class);
    private static final Pattern TOKEN_PATTERN =
            Pattern.compile("^tum_svc_([0-9a-f]{32})_([A-Za-z0-9_-]{32,})$");

    private final CrmServiceTokenRepository repository;
    private final CrmServiceTokenAuditRepository auditRepository;
    private final CrmAccessService accessService;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final Duration ttl;

    public CrmServiceTokenService(
            CrmServiceTokenRepository repository,
            CrmServiceTokenAuditRepository auditRepository,
            CrmAccessService accessService,
            WorkspaceMemberRepository workspaceMemberRepository,
            @Value("${app.service-token.ttl-days:90}") long ttlDays
    ) {
        this.repository = repository;
        this.auditRepository = auditRepository;
        this.accessService = accessService;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.ttl = Duration.ofDays(Math.max(1, ttlDays));
    }

    @Transactional(readOnly = true)
    public List<CrmServiceTokenDtos.ServiceTokenDto> list(AuthPrincipal principal) {
        CrmAccessService.Access access = accessService.requireOwner(principal);
        Instant now = Instant.now();
        return repository.findAllByWorkspaceIdOrderByCreatedAtDesc(access.workspace().getId())
                .stream()
                .map(token -> toDto(token, now))
                .toList();
    }

    @Transactional
    public CrmServiceTokenDtos.CreatedServiceTokenDto create(
            AuthPrincipal principal,
            CrmServiceTokenDtos.CreateServiceTokenRequest request
    ) {
        CrmAccessService.Access access = accessService.requireOwner(principal);
        if (!access.workspace().isCrmEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "Activa el CRM antes de crear tokens de servicio.");
        }

        List<String> scopes = normalizeScopes(request.scopes());
        Instant now = Instant.now();
        CrmServiceToken token = new CrmServiceToken();
        token.setId(UUID.randomUUID());
        token.setWorkspace(access.workspace());
        token.setCreatedBy(access.user());
        token.setName(request.name().trim());
        token.setScopes(String.join(",", scopes));
        String raw = rawToken(token.getId());
        token.setTokenHash(SecureTokens.hash(raw));
        token.setCreatedAt(now);
        token.setExpiresAt(now.plus(ttl));
        repository.save(token);
        log.info("Token de servicio CRM creado id={} workspace={} permisos={} por={}",
                token.getId(), access.workspace().getId(), scopes, access.user().getId());
        return new CrmServiceTokenDtos.CreatedServiceTokenDto(raw, toDto(token, now));
    }

    @Transactional
    public CrmServiceTokenDtos.ServiceTokenDto revoke(AuthPrincipal principal, UUID id) {
        CrmAccessService.Access access = accessService.requireOwner(principal);
        CrmServiceToken token = repository.findByIdAndWorkspaceId(id, access.workspace().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "El token no existe."));
        if (token.getRevokedAt() == null) {
            token.setRevokedAt(Instant.now());
            repository.save(token);
            log.info("Token de servicio CRM revocado id={} workspace={} por={}",
                    token.getId(), access.workspace().getId(), access.user().getId());
        }
        return toDto(token, Instant.now());
    }

    /**
     * Valida un token de servicio y actualiza su último uso. Devuelve vacío para
     * cualquier token inválido, caducado, revocado o cuyo emisor ya no sea del espacio.
     */
    @Transactional
    public Optional<Authenticated> authenticate(String rawToken) {
        if (rawToken == null || !rawToken.startsWith(TOKEN_PREFIX)) {
            return Optional.empty();
        }
        Matcher matcher = TOKEN_PATTERN.matcher(rawToken);
        if (!matcher.matches()) {
            return Optional.empty();
        }
        UUID id;
        try {
            id = UUID.fromString(withDashes(matcher.group(1)));
        } catch (IllegalArgumentException error) {
            return Optional.empty();
        }

        CrmServiceToken token = repository.findById(id).orElse(null);
        if (token == null) {
            return Optional.empty();
        }
        byte[] expected = hex(token.getTokenHash());
        byte[] received = hex(SecureTokens.hash(rawToken));
        if (expected == null || received == null || !MessageDigest.isEqual(expected, received)) {
            return Optional.empty();
        }

        Instant now = Instant.now();
        if (token.getRevokedAt() != null || !token.getExpiresAt().isAfter(now)) {
            return Optional.empty();
        }

        UUID workspaceId = token.getWorkspace().getId();
        UUID userId = token.getCreatedBy().getId();
        if (!workspaceMemberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId)) {
            return Optional.empty();
        }

        Set<String> scopes = Set.copyOf(parseScopes(token.getScopes()));
        if (!scopes.contains(SCOPE_READ) && !scopes.contains(SCOPE_WRITE)) {
            return Optional.empty();
        }

        token.setLastUsedAt(now);
        repository.save(token);
        return Optional.of(new Authenticated(token.getId(), workspaceId, userId, scopes));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAudit(UUID tokenId, UUID workspaceId, String method, String path, int status) {
        CrmServiceTokenAudit audit = new CrmServiceTokenAudit();
        audit.setTokenId(tokenId);
        audit.setWorkspaceId(workspaceId);
        audit.setMethod(method);
        audit.setPath(path);
        audit.setStatus(status);
        audit.setOccurredAt(Instant.now());
        auditRepository.save(audit);
    }

    private CrmServiceTokenDtos.ServiceTokenDto toDto(CrmServiceToken token, Instant now) {
        boolean active = token.getRevokedAt() == null && token.getExpiresAt().isAfter(now);
        return new CrmServiceTokenDtos.ServiceTokenDto(
                token.getId(),
                token.getName(),
                parseScopes(token.getScopes()),
                active,
                token.getCreatedAt(),
                token.getExpiresAt(),
                token.getLastUsedAt(),
                token.getRevokedAt()
        );
    }

    private List<String> normalizeScopes(List<String> requested) {
        LinkedHashSet<String> values = new LinkedHashSet<>();
        if (requested != null) {
            for (String raw : requested) {
                if (raw == null) continue;
                String scope = raw.trim();
                if (scope.isEmpty()) continue;
                if (!SCOPE_READ.equals(scope) && !SCOPE_WRITE.equals(scope)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Permiso no válido: " + scope + ".");
                }
                values.add(scope);
            }
        }
        if (values.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Elige al menos un permiso para el token.");
        }
        // Escribir en el CRM implica poder consultarlo.
        if (values.contains(SCOPE_WRITE)) {
            values.add(SCOPE_READ);
        }
        List<String> ordered = new ArrayList<>();
        ordered.add(SCOPE_READ);
        if (values.contains(SCOPE_WRITE)) ordered.add(SCOPE_WRITE);
        return ordered;
    }

    private static List<String> parseScopes(String raw) {
        List<String> scopes = new ArrayList<>();
        if (raw == null) return scopes;
        for (String part : raw.split(",")) {
            String scope = part.trim();
            if (SCOPE_READ.equals(scope) || SCOPE_WRITE.equals(scope)) {
                scopes.add(scope);
            }
        }
        if (scopes.contains(SCOPE_WRITE) && !scopes.contains(SCOPE_READ)) {
            scopes.add(0, SCOPE_READ);
        }
        return List.copyOf(scopes);
    }

    private static String rawToken(UUID id) {
        return TOKEN_PREFIX + id.toString().replace("-", "") + "_" + SecureTokens.random();
    }

    private static String withDashes(String value) {
        return value.substring(0, 8) + "-" + value.substring(8, 12) + "-" + value.substring(12, 16)
                + "-" + value.substring(16, 20) + "-" + value.substring(20);
    }

    private static byte[] hex(String value) {
        try {
            return HexFormat.of().parseHex(value);
        } catch (IllegalArgumentException error) {
            return null;
        }
    }

    public record Authenticated(UUID tokenId, UUID workspaceId, UUID userId, Set<String> scopes) {
    }
}
