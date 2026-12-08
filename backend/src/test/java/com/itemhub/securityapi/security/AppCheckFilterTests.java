package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class AppCheckFilterTests {
    @Test
    void enforceModeRejectsRequestsWithoutAnAppCheckToken() throws Exception {
        var filter = new AppCheckFilter(mock(FirebaseClientProvider.class), new ObjectMapper(), "enforce");
        var request = new MockHttpServletRequest("GET", "/api/items");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> {
            throw new AssertionError("A request without App Check reached the application");
        });

        assertEquals(401, response.getStatus());
        assertTrue(response.getContentAsString().contains("app_check_required"));
    }

    @Test
    void monitorModeAllowsRequestsWithoutAnAppCheckToken() throws Exception {
        var filter = new AppCheckFilter(mock(FirebaseClientProvider.class), new ObjectMapper(), "monitor");
        var request = new MockHttpServletRequest("GET", "/api/items");
        var response = new MockHttpServletResponse();
        var continued = new boolean[1];

        filter.doFilter(request, response, (req, res) -> continued[0] = true);

        assertTrue(continued[0]);
    }
}
