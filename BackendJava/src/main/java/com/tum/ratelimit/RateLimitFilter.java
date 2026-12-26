package com.tum.ratelimit;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tum.auth.AuthPrincipal;
import com.tum.auth.ClientIp;
import com.tum.common.ApiException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Map;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final ApiRateLimitService service;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final int generalPerMinute;
    private final int writePerMinute;
    private final int uploadPerMinute;

    public RateLimitFilter(
            ApiRateLimitService service,
            ObjectMapper objectMapper,
            @Value("${app.rate-limit.enabled:true}") boolean enabled,
            @Value("${app.rate-limit.general-per-minute:600}") int generalPerMinute,
            @Value("${app.rate-limit.write-per-minute:120}") int writePerMinute,
            @Value("${app.rate-limit.upload-per-minute:30}") int uploadPerMinute
    ) {
        this.service = service;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.generalPerMinute = generalPerMinute;
        this.writePerMinute = writePerMinute;
        this.uploadPerMinute = uploadPerMinute;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !enabled
                || !path.startsWith("/api/")
                || "OPTIONS".equalsIgnoreCase(request.getMethod())
                || path.equals("/api/health")
                || path.equals("/api/version");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String actor;
        if (authentication != null && authentication.getPrincipal() instanceof AuthPrincipal principal) {
            actor = principal.isService()
                    ? "service:" + principal.serviceTokenId()
                    : "user:" + principal.userId();
        } else {
            actor = "ip:" + ClientIp.resolve(request);
        }
        boolean upload = request.getContentType() != null
                && request.getContentType().toLowerCase().startsWith("multipart/");
        boolean write = !"GET".equalsIgnoreCase(request.getMethod())
                && !"HEAD".equalsIgnoreCase(request.getMethod());
        String bucket = upload ? "upload" : write ? "write" : "general";
        int limit = upload ? uploadPerMinute : write ? writePerMinute : generalPerMinute;
        try {
            service.check(bucket + ":" + actor, limit, 60);
        } catch (ApiException error) {
            response.setStatus(error.getStatus().value());
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            objectMapper.writeValue(response.getWriter(), Map.of("error", error.getMessage()));
            return;
        }
        filterChain.doFilter(request, response);
    }
}
