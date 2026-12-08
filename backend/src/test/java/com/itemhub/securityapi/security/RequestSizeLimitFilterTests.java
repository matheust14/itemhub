package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import jakarta.servlet.http.HttpServletRequestWrapper;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RequestSizeLimitFilterTests {
    @Test
    void rejectsOversizedChunkedJsonRequests() throws Exception {
        var filter = new RequestSizeLimitFilter(new ObjectMapper());
        var request = new MockHttpServletRequest("POST", "/api/items");
        request.setContent(new byte[1024 * 1024 + 1]);
        var chunkedRequest = new HttpServletRequestWrapper(request) {
            @Override
            public long getContentLengthLong() {
                return -1;
            }

            @Override
            public int getContentLength() {
                return -1;
            }
        };
        var response = new MockHttpServletResponse();
        var reachedApplication = new AtomicBoolean();

        filter.doFilter(chunkedRequest, response, (req, res) -> reachedApplication.set(true));

        assertEquals(413, response.getStatus());
        assertFalse(reachedApplication.get());
    }

    @Test
    void replaysValidRequestBodyForTheController() throws Exception {
        var filter = new RequestSizeLimitFilter(new ObjectMapper());
        var request = new MockHttpServletRequest("POST", "/api/items");
        request.setContent("{\"name\":\"Item\"}".getBytes(StandardCharsets.UTF_8));
        var response = new MockHttpServletResponse();
        var parsedBody = new StringBuilder();

        filter.doFilter(request, response, (wrapped, res) -> parsedBody.append(new String(
                ((jakarta.servlet.http.HttpServletRequest) wrapped).getInputStream().readAllBytes(),
                StandardCharsets.UTF_8)));

        assertTrue(parsedBody.toString().contains("\"name\":\"Item\""));
    }
}
