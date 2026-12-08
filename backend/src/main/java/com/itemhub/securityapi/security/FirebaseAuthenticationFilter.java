package com.itemhub.securityapi.security;

import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.cloud.firestore.DocumentSnapshot;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.exception.ApiErrorResponse;
import com.itemhub.securityapi.exception.ApiException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Component
public class FirebaseAuthenticationFilter extends OncePerRequestFilter {
    private static final Logger LOGGER = LoggerFactory.getLogger(FirebaseAuthenticationFilter.class);
    private static final String REQUEST_ACCESS_PATH = "/api/request-access";
    private static final String CURRENT_USER_PATH = "/api/auth/me";
    private final FirebaseClientProvider firebase;
    private final AuditService audit;
    private final RateLimitFilter rateLimit;
    private final boolean requireAdminTotp;

    public FirebaseAuthenticationFilter(
            FirebaseClientProvider firebase,
            AuditService audit,
            RateLimitFilter rateLimit,
            @org.springframework.beans.factory.annotation.Value("${app.security.require-admin-totp:false}")
            boolean requireAdminTotp) {
        this.firebase = firebase;
        this.audit = audit;
        this.rateLimit = rateLimit;
        this.requireAdminTotp = requireAdminTotp;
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
        if (SecurityContextHolder.getContext().getAuthentication() != null) {
            filterChain.doFilter(request, response);
            return;
        }
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.matches("(?i)^Bearer\\s+\\S+$")) {
            if (rateLimit.rejectIpOnly(request, response)) {
                return;
            }
            writeError(response, HttpStatus.UNAUTHORIZED, "unauthenticated", "Entre novamente para continuar.");
            return;
        }

        try {
            String idToken = authorization.replaceFirst("(?i)^Bearer\\s+", "");
            FirebaseToken token;
            try {
                token = firebase.auth().verifyIdToken(idToken, true);
            } catch (FirebaseAuthException | IllegalArgumentException exception) {
                if (rateLimit.rejectIpOnly(request, response)) {
                    return;
                }
                writeError(response, HttpStatus.UNAUTHORIZED, "invalid_token",
                        "Sua sessão expirou ou não é válida. Entre novamente.");
                return;
            }
            if (!Boolean.TRUE.equals(token.getClaims().get("email_verified"))) {
                if (rateLimit.rejectIpOnly(request, response)) {
                    return;
                }
                recordAuthorizationFailure(request, token, Map.of(), "UNVERIFIED", "email_unverified");
                writeError(response, HttpStatus.FORBIDDEN, "email_unverified",
                        "Confirme seu e-mail antes de continuar.");
                return;
            }

            DocumentSnapshot profile = firebase.firestore().collection("users").document(token.getUid())
                    .get().get(4, TimeUnit.SECONDS);
            Map<String, Object> data = profile.exists() ? profile.getData() : Map.of();
            String status = stringValue(data.get("status"));
            if (status.isBlank()) {
                status = Boolean.TRUE.equals(token.getClaims().get("approved")) && profile.exists()
                        ? "APPROVED" : "PENDING";
            }
            boolean active = !Boolean.FALSE.equals(data.get("active"))
                    && !Boolean.TRUE.equals(data.get("removido"));
            boolean approved = profile.exists() && active && "APPROVED".equals(status);
            boolean requestAccess = REQUEST_ACCESS_PATH.equals(request.getRequestURI());
            boolean currentUser = CURRENT_USER_PATH.equals(request.getRequestURI());
            if (!approved && !currentUser
                    && !(requestAccess && !"BLOCKED".equals(status) && !"REMOVED".equals(status) && active)) {
                String code = "PENDING".equals(status) ? "approval_required" : "account_unavailable";
                String message = "PENDING".equals(status)
                        ? "Sua solicitação de acesso aguarda aprovação."
                        : "Esta conta não está autorizada a acessar o ItemHub.";
                if (rateLimit.rejectIpOnly(request, response)) {
                    return;
                }
                recordAuthorizationFailure(request, token, data, status, code);
                writeError(response, HttpStatus.FORBIDDEN, code, message);
                return;
            }

            Object roleClaim = data.getOrDefault("role", token.getClaims().get("role"));
            AppRole role = AppRole.from(roleClaim);
            boolean totpAuthenticated = hasTotpSecondFactor(token);
            if (AdminMfaPolicy.rejects(role, requireAdminTotp, totpAuthenticated)) {
                recordAuthorizationFailure(request, token, data, status, "admin_mfa_required");
                writeError(response, HttpStatus.FORBIDDEN, "admin_mfa_required",
                        "Administradores precisam entrar com autenticação TOTP.");
                return;
            }
            FirebasePrincipal principal = new FirebasePrincipal(
                    token.getUid(),
                    token.getEmail() == null ? "" : token.getEmail(),
                    data.get("displayName") instanceof String name && !name.isBlank()
                            ? name : token.getName() == null ? "" : token.getName(),
                    role,
                    status,
                    approved,
                    numberValue(token.getClaims().get("auth_time")),
                    totpAuthenticated);
            var authentication = new UsernamePasswordAuthenticationToken(
                    principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + role.name())));
            SecurityContextHolder.getContext().setAuthentication(authentication);
            filterChain.doFilter(request, response);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            writeError(response, HttpStatus.SERVICE_UNAVAILABLE, "firebase_unavailable",
                    "O serviço de autenticação está temporariamente indisponível.");
        } catch (ExecutionException | TimeoutException exception) {
            writeError(response, HttpStatus.SERVICE_UNAVAILABLE, "firebase_unavailable",
                    "O serviço de autenticação está temporariamente indisponível.");
        } catch (ApiException exception) {
            writeError(response, exception.status(), exception.code(), exception.getMessage());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private String stringValue(Object value) {
        return value == null ? "" : value.toString().trim().toUpperCase(java.util.Locale.ROOT);
    }

    private boolean hasTotpSecondFactor(FirebaseToken token) {
        Object firebaseClaim = token.getClaims().get("firebase");
        if (!(firebaseClaim instanceof Map<?, ?> claims)) {
            return false;
        }
        return "totp".equals(claims.get("sign_in_second_factor"));
    }

    private long numberValue(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private void recordAuthorizationFailure(
            HttpServletRequest request, FirebaseToken token, Map<String, Object> profile, String status, String code) {
        Object roleValue = profile.getOrDefault("role", token.getClaims().get("role"));
        FirebasePrincipal principal = new FirebasePrincipal(
                token.getUid(),
                token.getEmail() == null ? "" : token.getEmail(),
                token.getName() == null ? "" : token.getName(),
                AppRole.from(roleValue),
                status,
                false);
        try {
            audit.append(audit.event(principal, "AUTHORIZATION_DENIED", "API", request.getRequestURI(),
                    "Acesso negado: " + code, List.of(), request));
        } catch (Exception exception) {
            LOGGER.error("Não foi possível registrar uma falha de autorização. correlationId={} exceptionType={}",
                    MDC.get("correlationId"), exception.getClass().getSimpleName());
        }
    }

    private void writeError(HttpServletResponse response, HttpStatus status, String code, String message)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store, max-age=0");
        var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
        mapper.writeValue(response.getOutputStream(),
                new ApiErrorResponse(code, message, MDC.get("correlationId")));
    }
}
