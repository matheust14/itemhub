package com.itemhub.securityapi.service;

import org.owasp.html.PolicyFactory;
import org.owasp.html.Sanitizers;
import org.springframework.stereotype.Component;

@Component
public class TextSanitizer {
    private static final PolicyFactory SAFE_FORMATTING = Sanitizers.FORMATTING;

    public String sanitize(String value) {
        return value == null ? "" : SAFE_FORMATTING.sanitize(value).trim();
    }
}
