package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.itemhub.securityapi.exception.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();
    private final AtomicLong requestCount = new AtomicLong();
    private final ObjectMapper objectMapper;

    public RateLimitFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
                || request.getRequestURI().startsWith("/actuator/health");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        Limits limits = limitsFor(request);
        long now = System.currentTimeMillis();
        String ip = request.getRemoteAddr() == null ? "unknown" : request.getRemoteAddr();
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String uid = authentication != null && authentication.getPrincipal() instanceof FirebasePrincipal principal
                ? principal.uid() : "anonymous";

        long retryAfter = Math.max(
                consume("ip:" + ip + ":" + limits.key(), limits, now),
                consume("uid:" + uid + ":" + limits.key(), limits, now));
        if (retryAfter > 0) {
            writeRateLimited(response, retryAfter);
            return;
        }
        if (requestCount.incrementAndGet() % 10_000 == 0) {
            windows.entrySet().removeIf(entry -> now - entry.getValue().startedAt > entry.getValue().windowMillis * 2);
        }
        filterChain.doFilter(request, response);
    }

    public boolean rejectIpOnly(HttpServletRequest request, HttpServletResponse response) throws IOException {
        Limits limits = limitsFor(request);
        long now = System.currentTimeMillis();
        String ip = request.getRemoteAddr() == null ? "unknown" : request.getRemoteAddr();
        long retryAfter = consume("ip:" + ip + ":" + limits.key(), limits, now);
        if (retryAfter == 0) {
            return false;
        }
        writeRateLimited(response, retryAfter);
        return true;
    }

    private void writeRateLimited(HttpServletResponse response, long retryAfter) throws IOException {
        response.setStatus(429);
        response.setHeader("Retry-After", Long.toString(retryAfter));
        response.setHeader("Cache-Control", "no-store, max-age=0");
        response.setContentType("application/json");
        objectMapper.writeValue(response.getOutputStream(), new ApiErrorResponse(
                "rate_limited", "Muitas solicitações. Aguarde e tente novamente.", MDC.get("correlationId")));
    }

    private long consume(String key, Limits limits, long now) {
        Window window = windows.compute(key, (ignored, current) -> {
            if (current == null || now - current.startedAt >= limits.windowMillis()) {
                return new Window(now, 1, limits.windowMillis());
            }
            current.count++;
            return current;
        });
        if (window.count <= limits.maxRequests()) {
            return 0;
        }
        return Math.max(1, Duration.ofMillis(window.startedAt + window.windowMillis - now).toSeconds());
    }

    private Limits limitsFor(HttpServletRequest request) {
        String path = request.getRequestURI();
        if ("/api/request-access".equals(path)) {
            return new Limits("access", 3, Duration.ofHours(1).toMillis());
        }
        if ("/api/login-event".equals(path)) {
            return new Limits("login", 10, Duration.ofMinutes(1).toMillis());
        }
        if (path.startsWith("/api/") && (path.contains("admin") || path.contains("role")
                || path.contains("approve") || path.contains("blocked") || path.contains("remove-user"))) {
            return new Limits("admin", 20, Duration.ofMinutes(1).toMillis());
        }
        return new Limits("general", 120, Duration.ofMinutes(1).toMillis());
    }

    private record Limits(String key, int maxRequests, long windowMillis) {
    }

    private static final class Window {
        private final long startedAt;
        private final long windowMillis;
        private int count;

        private Window(long startedAt, int count, long windowMillis) {
            this.startedAt = startedAt;
            this.count = count;
            this.windowMillis = windowMillis;
        }
    }
}
