package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RecentAuthenticationFilterTests {
    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void staleAuthenticationIsRejectedForCriticalActions() throws Exception {
        long now = Instant.now().getEpochSecond();
        var principal = new FirebasePrincipal(
                "admin", "admin@example.test", "Admin", AppRole.ADMIN, "APPROVED", true, now - 301, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
        var filter = new RecentAuthenticationFilter(new ObjectMapper());
        var request = new MockHttpServletRequest("POST", "/api/set-role");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> {
            throw new AssertionError("A stale authentication reached a critical action");
        });

        assertEquals(403, response.getStatus());
        assertTrue(response.getContentAsString().contains("reauthentication_required"));
    }

    @Test
    void freshAuthenticationCanContinueToCriticalAction() throws Exception {
        long now = Instant.now().getEpochSecond();
        var principal = new FirebasePrincipal(
                "admin", "admin@example.test", "Admin", AppRole.ADMIN, "APPROVED", true, now, true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, List.of()));
        var filter = new RecentAuthenticationFilter(new ObjectMapper());
        var request = new MockHttpServletRequest("POST", "/api/set-role");
        var response = new MockHttpServletResponse();
        var continued = new boolean[1];

        filter.doFilter(request, response, (req, res) -> continued[0] = true);

        assertTrue(continued[0]);
    }
}
