package com.itemhub.securityapi.audit;

import com.google.cloud.firestore.FieldValue;
import com.itemhub.securityapi.repository.AuditRepository;
import com.itemhub.securityapi.security.AppRole;
import com.itemhub.securityapi.security.FirebasePrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuditServiceTests {
    @Test
    void createsServerAuditEventWithActorResourceAndRequestContext() {
        var service = new AuditService(mock(AuditRepository.class));
        var actor = new FirebasePrincipal("uid-7", "user@example.test", "Test User",
                AppRole.ADMIN, "APPROVED", true);
        var request = mock(HttpServletRequest.class);
        when(request.getRemoteAddr()).thenReturn("203.0.113.7");
        when(request.getHeader("User-Agent")).thenReturn("ItemHub test");

        Map<String, Object> event = service.event(actor, "ROLE_CHANGE", "User", "uid-9",
                "Changed role", List.of(Map.of("field", "role", "before", "USER", "after", "ADMIN")), request);

        assertEquals("uid-7", event.get("userId"));
        assertEquals("ROLE_CHANGE", event.get("action"));
        assertEquals("User", event.get("entity"));
        assertEquals("uid-9", event.get("entityId"));
        assertEquals("203.0.113.7", event.get("ip"));
        assertEquals("ItemHub test", event.get("userAgent"));
        assertInstanceOf(FieldValue.class, event.get("criadoEm"));
    }
}
