package com.itemhub.securityapi.security;

import com.itemhub.securityapi.exception.ApiErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class HttpsEnforcementFilter extends OncePerRequestFilter {
    private final boolean forceHttps;
    private final ObjectMapper objectMapper;

    public HttpsEnforcementFilter(
            @Value("${app.force-https:false}") boolean forceHttps,
            ObjectMapper objectMapper) {
        this.forceHttps = forceHttps;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !forceHttps || "OPTIONS".equalsIgnoreCase(request.getMethod())
                || request.getRequestURI().startsWith("/actuator/health");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String forwardedProto = request.getHeader("X-Forwarded-Proto");
        if (request.isSecure() || "https".equalsIgnoreCase(forwardedProto)) {
            filterChain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store, max-age=0");
        objectMapper.writeValue(response.getOutputStream(),
                new ApiErrorResponse("https_required", "Use uma conexão HTTPS.", MDC.get("correlationId")));
    }
}
