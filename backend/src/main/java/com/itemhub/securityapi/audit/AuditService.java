package com.itemhub.securityapi.audit;

import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.Transaction;
import com.itemhub.securityapi.repository.AuditRepository;
import com.itemhub.securityapi.security.FirebasePrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AuditService {
    private final AuditRepository repository;

    public AuditService(AuditRepository repository) {
        this.repository = repository;
    }

    public DocumentReference newDocument() {
        return repository.newDocument();
    }

    public Map<String, Object> event(
            FirebasePrincipal actor,
            String action,
            String entity,
            String entityId,
            String details,
            List<Map<String, String>> changes,
            HttpServletRequest request) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("userId", actor.uid());
        event.put("userName", truncate(actor.displayName().isBlank() ? actor.email() : actor.displayName(), 160));
        event.put("userRole", actor.role().name());
        event.put("action", truncate(action, 60));
        event.put("entity", truncate(entity, 60));
        event.put("entityId", truncate(entityId, 128));
        event.put("details", truncate(details, 500));
        event.put("changes", changes == null ? List.of() : changes.stream()
                .limit(10)
                .map(change -> Map.of(
                        "field", truncate(change.getOrDefault("field", ""), 100),
                        "before", truncate(change.getOrDefault("before", ""), 200),
                        "after", truncate(change.getOrDefault("after", ""), 200)))
                .toList());
        event.put("ip", truncate(request.getRemoteAddr() == null ? "" : request.getRemoteAddr(), 64));
        event.put("userAgent", truncate(request.getHeader("User-Agent") == null
                ? "" : request.getHeader("User-Agent"), 512));
        event.put("criadoEm", FieldValue.serverTimestamp());
        return event;
    }

    public void addToTransaction(Transaction transaction, DocumentReference reference, Map<String, Object> event) {
        repository.addToTransaction(transaction, reference, event);
    }

    public void append(Map<String, Object> event) throws Exception {
        repository.append(event);
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return "";
        }
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}
