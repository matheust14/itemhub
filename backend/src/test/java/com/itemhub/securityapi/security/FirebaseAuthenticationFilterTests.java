package com.itemhub.securityapi.security;

import com.google.firebase.auth.FirebaseAuth;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class FirebaseAuthenticationFilterTests {
    @AfterEach
    void clearSecurityContext() {
        org.springframework.security.core.context.SecurityContextHolder.clearContext();
    }

    @Test
    void requestWithoutBearerTokenIsRejected() throws Exception {
        var filter = new FirebaseAuthenticationFilter(
                mock(FirebaseClientProvider.class), mock(AuditService.class), mock(RateLimitFilter.class), false);
        var request = new MockHttpServletRequest("GET", "/api/auth/me");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> {
            throw new AssertionError("Unauthenticated request reached the application");
        });

        assertEquals(401, response.getStatus());
        org.junit.jupiter.api.Assertions.assertTrue(response.getContentType().startsWith("application/json"));
    }

    @Test
    void invalidBearerTokenIsRejected() throws Exception {
        var provider = mock(FirebaseClientProvider.class);
        var firebaseAuth = mock(FirebaseAuth.class);
        when(provider.auth()).thenReturn(firebaseAuth);
        when(firebaseAuth.verifyIdToken(anyString(), eq(true)))
                .thenThrow(new IllegalArgumentException("invalid token"));

        var filter = new FirebaseAuthenticationFilter(
                provider, mock(AuditService.class), mock(RateLimitFilter.class), false);
        var request = new MockHttpServletRequest("GET", "/api/auth/me");
        request.addHeader("Authorization", "Bearer invalid");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> {
            throw new AssertionError("Invalid token reached the application");
        });

        assertEquals(401, response.getStatus());
    }
}
