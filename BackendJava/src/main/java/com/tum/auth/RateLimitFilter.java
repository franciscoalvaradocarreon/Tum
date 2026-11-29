package com.tum.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_SECONDS = 60;

    private final boolean enabled;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimitFilter(@Value("${app.rate-limit.enabled:true}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        if (!enabled || !"POST".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        int limit = limitFor(request.getRequestURI());
        if (limit == 0) {
            filterChain.doFilter(request, response);
            return;
        }

        String key = ClientIp.resolve(request) + ":" + request.getRequestURI();
        Window window = windows.compute(key, (ignored, current) -> {
            Instant now = Instant.now();
            if (current == null || current.started.isBefore(now.minusSeconds(WINDOW_SECONDS))) {
                return new Window(now, 1);
            }
            return new Window(current.started, current.count + 1);
        });

        if (window.count > limit) {
            response.setStatus(429);
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");
            response.setHeader("Retry-After", String.valueOf(WINDOW_SECONDS));
            response.getWriter().write("{\"error\":\"Demasiadas solicitudes. Intenta de nuevo en un minuto.\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private int limitFor(String path) {
        if ("/api/auth/login".equals(path)) return 10;
        if ("/api/auth/forgot-password".equals(path)) return 5;
        if ("/api/auth/reset-password".equals(path)) return 10;
        if (path.startsWith("/api/invitations/") && path.endsWith("/accept")) return 10;
        if (path.startsWith("/api/projects/") && path.endsWith("/invitations")) return 10;
        return 0;
    }

    private record Window(Instant started, int count) {
    }
}
