package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.itemhub.securityapi.exception.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Set;

@Component
public class RecentAuthenticationFilter extends OncePerRequestFilter {
    private static final long MAX_AUTH_AGE_SECONDS = 300;
    private static final long FUTURE_CLOCK_SKEW_SECONDS = 30;
    private static final Set<String> EXACT_PATHS = Set.of(
            "/api/set-role", "/api/set-blocked", "/api/remove-user",
            "/api/approve-access", "/api/reject-access", "/api/audit/export");
    private final ObjectMapper objectMapper;

    public RecentAuthenticationFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !EXACT_PATHS.contains(path)
                && !path.startsWith("/api/reports/")
                && !path.startsWith("/api/admin/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof FirebasePrincipal principal)
                || !isFresh(principal.authTime(), Instant.now().getEpochSecond())) {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");
            response.setHeader("Cache-Control", "no-store, max-age=0");
            objectMapper.writeValue(response.getOutputStream(), new ApiErrorResponse(
                    "reauthentication_required", "Reautentique-se antes de continuar.",
                    MDC.get("correlationId")));
            return;
        }
        filterChain.doFilter(request, response);
    }

    static boolean isFresh(long authTime, long now) {
        return authTime > 0
                && authTime <= now + FUTURE_CLOCK_SKEW_SECONDS
                && now - authTime <= MAX_AUTH_AGE_SECONDS;
    }
}
