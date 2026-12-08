package com.itemhub.securityapi.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Query;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class AuditQueryService {
    private final FirebaseClientProvider firebase;

    public AuditQueryService(FirebaseClientProvider firebase) {
        this.firebase = firebase;
    }

    public Map<String, Object> page(
            int pageSize, String cursor, String action, String entity, String userId,
            String from, String to) throws Exception {
        if (pageSize < 1 || pageSize > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_page_size",
                    "O tamanho da página deve estar entre 1 e 100.");
        }
        Query query = firebase.firestore().collection("auditLogs")
                .orderBy("criadoEm", Query.Direction.DESCENDING);
        if (action != null && !action.isBlank()) query = query.whereEqualTo("action", action);
        if (entity != null && !entity.isBlank()) query = query.whereEqualTo("entity", entity);
        if (userId != null && !userId.isBlank()) query = query.whereEqualTo("userId", userId);
        if (from != null && !from.isBlank()) {
            query = query.whereGreaterThanOrEqualTo("criadoEm", timestamp(from));
        }
        if (to != null && !to.isBlank()) {
            query = query.whereLessThan("criadoEm", timestamp(to));
        }
        if (cursor != null && !cursor.isBlank()) {
            DocumentSnapshot cursorDocument = firebase.firestore().collection("auditLogs").document(cursor)
                    .get().get(5, TimeUnit.SECONDS);
            if (!cursorDocument.exists()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_cursor", "Cursor de paginação inválido.");
            }
            query = query.startAfter(cursorDocument);
        }
        var snapshot = query.limit(pageSize + 1).get().get(10, TimeUnit.SECONDS);
        List<Map<String, Object>> logs = new ArrayList<>();
        for (DocumentSnapshot document : snapshot.getDocuments().stream().limit(pageSize).toList()) {
            Map<String, Object> log = new HashMap<>(document.getData());
            log.put("id", document.getId());
            logs.add(log);
        }
        String nextCursor = logs.size() == pageSize && snapshot.size() > pageSize
                ? String.valueOf(logs.get(logs.size() - 1).get("id")) : null;
        return Map.of("logs", logs, "nextCursor", nextCursor == null ? "" : nextCursor,
                "hasMore", snapshot.size() > pageSize);
    }

    private Timestamp timestamp(String value) {
        try {
            Instant instant = Instant.parse(value);
            return Timestamp.ofTimeSecondsAndNanos(instant.getEpochSecond(), instant.getNano());
        } catch (RuntimeException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_date",
                    "Informe datas ISO-8601 válidas para filtrar a auditoria.");
        }
    }
}
