package com.itemhub.securityapi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.itemhub.securityapi.exception.ApiErrorResponse;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

@Component
public class RequestSizeLimitFilter extends OncePerRequestFilter {
    private static final int MAX_JSON_BYTES = 1024 * 1024;
    private static final int MAX_MULTIPART_BYTES = 6 * 1024 * 1024;
    private final ObjectMapper objectMapper;

    public RequestSizeLimitFilter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            jakarta.servlet.FilterChain filterChain) throws ServletException, IOException {
        String contentType = request.getContentType();
        boolean multipart = contentType != null && contentType.toLowerCase(java.util.Locale.ROOT)
                .startsWith("multipart/");
        int maxBytes = multipart ? MAX_MULTIPART_BYTES : MAX_JSON_BYTES;
        if (request.getContentLengthLong() > maxBytes) {
            reject(response);
            return;
        }
        if (multipart || "GET".equalsIgnoreCase(request.getMethod())
                || "HEAD".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        byte[] body = request.getInputStream().readNBytes(maxBytes + 1);
        if (body.length > maxBytes) {
            reject(response);
            return;
        }
        filterChain.doFilter(new BodyRequestWrapper(request, body), response);
    }

    private void reject(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader("Cache-Control", "no-store, max-age=0");
        objectMapper.writeValue(response.getOutputStream(),
                new ApiErrorResponse("payload_too_large", "O corpo da solicitação excede o limite permitido.",
                        MDC.get("correlationId")));
    }

    private static final class BodyRequestWrapper extends HttpServletRequestWrapper {
        private final byte[] body;
        private final ByteArrayInputStream input;
        private final ServletInputStream servletInput;

        private BodyRequestWrapper(HttpServletRequest request, byte[] body) {
            super(request);
            this.body = body;
            this.input = new ByteArrayInputStream(body);
            this.servletInput = new ServletInputStream() {
                @Override
                public int read() {
                    return input.read();
                }

                @Override
                public boolean isFinished() {
                    return input.available() == 0;
                }

                @Override
                public boolean isReady() {
                    return true;
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                    throw new IllegalStateException("Async request bodies are not supported.");
                }
            };
        }

        @Override
        public ServletInputStream getInputStream() {
            return servletInput;
        }

        @Override
        public BufferedReader getReader() {
            String encoding = getCharacterEncoding();
            return new BufferedReader(new InputStreamReader(servletInput,
                    encoding == null ? StandardCharsets.UTF_8 : java.nio.charset.Charset.forName(encoding)));
        }

        @Override
        public int getContentLength() {
            return body.length;
        }

        @Override
        public long getContentLengthLong() {
            return body.length;
        }
    }
}
