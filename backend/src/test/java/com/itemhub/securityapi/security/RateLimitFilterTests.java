package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RateLimitFilterTests {
    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void administrativeRequestsReceive429AfterConfiguredLimit() throws Exception {
        var principal = new FirebasePrincipal("admin-1", "admin@example.test", "Admin",
                AppRole.ADMIN, "APPROVED", true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
        var filter = new RateLimitFilter(new ObjectMapper());
        var downstreamCalls = new AtomicInteger();
        MockHttpServletResponse lastResponse = null;

        for (int index = 0; index < 21; index++) {
            var request = new MockHttpServletRequest("POST", "/api/set-role");
            request.setRemoteAddr("203.0.113.10");
            var response = new MockHttpServletResponse();
            filter.doFilter(request, response, (req, res) -> downstreamCalls.incrementAndGet());
            lastResponse = response;
        }

        assertEquals(20, downstreamCalls.get());
        assertNotNull(lastResponse);
        assertEquals(429, lastResponse.getStatus());
        long retryAfter = Long.parseLong(lastResponse.getHeader("Retry-After"));
        assertTrue(retryAfter > 0 && retryAfter <= 60);
    }

    @Test
    void unauthenticatedAccessRequestsAreLimitedByIp() throws Exception {
        var filter = new RateLimitFilter(new ObjectMapper());
        MockHttpServletResponse lastResponse = null;
        boolean rejected = false;

        for (int index = 0; index < 4; index++) {
            var request = new MockHttpServletRequest("POST", "/api/request-access");
            request.setRemoteAddr("203.0.113.11");
            var response = new MockHttpServletResponse();
            rejected = filter.rejectIpOnly(request, response);
            lastResponse = response;
        }

        assertTrue(rejected);
        assertNotNull(lastResponse);
        assertEquals(429, lastResponse.getStatus());
        assertNotNull(lastResponse.getHeader("Retry-After"));
    }
}
