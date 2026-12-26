package com.tum.auth;

import com.tum.crm.CrmServiceTokenService;
import com.tum.user.User;
import com.tum.user.UserRepository;
import com.tum.workspace.WorkspaceMemberRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthFilter.class);

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final CrmServiceTokenService crmServiceTokenService;

    public JwtAuthFilter(
            JwtService jwtService,
            UserRepository userRepository,
            WorkspaceMemberRepository workspaceMemberRepository,
            CrmServiceTokenService crmServiceTokenService
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.crmServiceTokenService = crmServiceTokenService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            if (token.startsWith(CrmServiceTokenService.TOKEN_PREFIX)) {
                handleServiceToken(request, response, filterChain, token);
                return;
            }
            try {
                Claims claims = jwtService.parse(token);
                if ("mfa".equals(claims.get("purpose", String.class))) {
                    filterChain.doFilter(request, response);
                    return;
                }
                UUID userId = UUID.fromString(claims.getSubject());
                UUID workspaceId = UUID.fromString(claims.get("workspaceId", String.class));

                User user = userRepository.findById(userId).orElse(null);
                boolean member = workspaceMemberRepository.existsByWorkspaceIdAndUserId(workspaceId, userId);
                Integer tokenVersion = claims.get("ver", Integer.class);

                if (user != null && member && (tokenVersion == null || tokenVersion == user.getSessionVersion())) {
                    AuthPrincipal principal = new AuthPrincipal(userId, workspaceId, user.getEmail(), user.getName());
                    var authentication = new UsernamePasswordAuthenticationToken(
                            principal,
                            null,
                            List.of(new SimpleGrantedAuthority("ROLE_USER"))
                    );
                    SecurityContext context = SecurityContextHolder.createEmptyContext();
                    context.setAuthentication(authentication);
                    SecurityContextHolder.setContext(context);
                }
            } catch (JwtException | IllegalArgumentException error) {
                log.debug("Token inválido: {}", error.getMessage());
            }
        }

        filterChain.doFilter(request, response);
    }

    /**
     * Los tokens de servicio solo pueden usarse en la API del CRM. La gestion de
     * tokens queda fuera: es una operacion de humanos propietarios del espacio.
     */
    private void handleServiceToken(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain,
            String token
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean crmPath = "/api/crm".equals(path) || path.startsWith("/api/crm/");
        boolean tokenAdminPath = "/api/crm/service-tokens".equals(path)
                || path.startsWith("/api/crm/service-tokens/");
        if (!crmPath || tokenAdminPath) {
            filterChain.doFilter(request, response);
            return;
        }
        CrmServiceTokenService.Authenticated service = crmServiceTokenService.authenticate(token).orElse(null);
        if (service == null) {
            filterChain.doFilter(request, response);
            return;
        }

        AuthPrincipal principal = new AuthPrincipal(
                service.userId(),
                service.workspaceId(),
                "",
                "Token de servicio",
                service.tokenId(),
                service.scopes()
        );
        var authentication = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_SERVICE_CRM"))
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        log.info("Token de servicio CRM autenticado id={} workspace={} metodo={} ruta={}",
                service.tokenId(), service.workspaceId(), request.getMethod(), path);

        int status = 500;
        try {
            filterChain.doFilter(request, response);
            status = response.getStatus();
        } finally {
            try {
                crmServiceTokenService.recordAudit(
                        service.tokenId(), service.workspaceId(), request.getMethod(), path, status
                );
            } catch (RuntimeException error) {
                log.warn("No se pudo registrar la auditoría del token {}: {}",
                        service.tokenId(), error.getMessage());
            }
        }
    }
}
