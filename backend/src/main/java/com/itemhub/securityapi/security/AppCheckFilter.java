package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.FirebaseException;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.exception.ApiErrorResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Locale;

@Component
public class AppCheckFilter extends OncePerRequestFilter {
    private static final Logger LOGGER = LoggerFactory.getLogger(AppCheckFilter.class);
    private final FirebaseClientProvider firebase;
    private final ObjectMapper objectMapper;
    private final Mode mode;
    private final java.util.concurrent.atomic.AtomicLong missingTokenCount = new java.util.concurrent.atomic.AtomicLong();
    private final java.util.concurrent.atomic.AtomicLong invalidTokenCount = new java.util.concurrent.atomic.AtomicLong();

    public AppCheckFilter(
            FirebaseClientProvider firebase,
            ObjectMapper objectMapper,
            @Value("${app.check.mode:monitor}") String configuredMode) {
        this.firebase = firebase;
        this.objectMapper = objectMapper;
        this.mode = Mode.from(configuredMode);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return "OPTIONS".equalsIgnoreCase(request.getMethod())
                || request.getRequestURI().startsWith("/actuator/health")
                || mode == Mode.OFF;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String appCheckToken = request.getHeader("X-Firebase-AppCheck");
        if (appCheckToken == null || appCheckToken.isBlank()) {
            rejectOrContinue(request, response, filterChain, "missing");
            return;
        }
        try {
            firebase.appCheck().verifyToken(appCheckToken);
            filterChain.doFilter(request, response);
        } catch (FirebaseException | IllegalArgumentException exception) {
            rejectOrContinue(request, response, filterChain, "invalid");
        }
    }

    private void rejectOrContinue(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain,
            String reason) throws IOException, ServletException {
        if (mode == Mode.MONITOR) {
            long count = "missing".equals(reason)
                    ? missingTokenCount.incrementAndGet()
                    : invalidTokenCount.incrementAndGet();
            if (count == 1 || count % 100 == 0) {
                LOGGER.warn("Firebase App Check token {}. count={} correlationId={}",
                        reason, count, MDC.get("correlationId"));
            }
            filterChain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store, max-age=0");
        objectMapper.writeValue(response.getOutputStream(), new ApiErrorResponse(
                "app_check_required", "A validação de integridade do aplicativo falhou.",
                MDC.get("correlationId")));
    }

    private enum Mode {
        OFF,
        MONITOR,
        ENFORCE;

        static Mode from(String value) {
            try {
                return valueOf(value.trim().toUpperCase(Locale.ROOT));
            } catch (RuntimeException exception) {
                throw new IllegalStateException("app.check.mode must be off, monitor, or enforce");
            }
        }
    }
}
