package com.itemhub.securityapi.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Query;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class DashboardService {
    private final FirebaseClientProvider firebase;

    public DashboardService(FirebaseClientProvider firebase) {
        this.firebase = firebase;
    }

    public Map<String, Object> summarize(int days, String categoryId) throws Exception {
        if (days != 7 && days != 30 && days != 365) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_period",
                    "O período deve ser 7, 30 ou 365 dias.");
        }
        Instant start = Instant.now().minusSeconds(days * 24L * 60L * 60L);
        Timestamp startTimestamp = Timestamp.ofTimeSecondsAndNanos(start.getEpochSecond(), start.getNano());

        List<DocumentSnapshot> items = readAll("items");
        long totalQuantity = 0;
        Map<String, Map<String, Object>> categories = new LinkedHashMap<>();
        Map<String, String> itemCategories = new HashMap<>();
        Map<String, Long> statuses = new LinkedHashMap<>();
        for (DocumentSnapshot item : items) {
            String itemCategoryId = string(item.get("categoriaId"));
            itemCategories.put(item.getId(), itemCategoryId);
            if (categoryId != null && !categoryId.isBlank() && !categoryId.equals(itemCategoryId)) {
                continue;
            }
            long quantity = number(item.get("quantidade"));
            totalQuantity += quantity;
            long minimum = number(item.get("quantidadeMinima"));
            String status = string(item.get("status"));
            if (status.isBlank()) {
                status = quantity <= 0 ? "INDISPONIVEL"
                        : quantity <= minimum ? "ESTOQUE_BAIXO" : "DISPONIVEL";
            }
            statuses.merge(status, 1L, Long::sum);
            Map<String, Object> category = categories.computeIfAbsent(itemCategoryId, ignored -> {
                Map<String, Object> row = new HashMap<>();
                row.put("categoryId", itemCategoryId);
                row.put("name", string(item.get("categoria")).isBlank() ? "Geral" : item.get("categoria"));
                row.put("itemCount", 0L);
                row.put("quantity", 0L);
                return row;
            });
            category.put("itemCount", number(category.get("itemCount")) + 1);
            category.put("quantity", number(category.get("quantity")) + quantity);
        }

        Map<LocalDate, Map<String, Long>> movementDays = new LinkedHashMap<>();
        List<DocumentSnapshot> movementDocs = readMovements(startTimestamp);
        for (DocumentSnapshot movement : movementDocs) {
            if (categoryId != null && !categoryId.isBlank()) {
                String itemId = string(movement.get("itemId"));
                if (!categoryId.equals(itemCategories.get(itemId))) {
                    continue;
                }
            }
            Object createdAt = movement.get("criadoEm");
            if (!(createdAt instanceof Timestamp timestamp)) {
                continue;
            }
            LocalDate date = timestamp.toDate().toInstant().atZone(ZoneOffset.UTC).toLocalDate();
            String type = string(movement.get("type"));
            movementDays.computeIfAbsent(date, ignored -> new HashMap<>())
                    .merge(type, number(movement.get("quantity")), Long::sum);
        }

        List<Map<String, Object>> timeline = new ArrayList<>();
        LocalDate firstDay = start.atZone(ZoneOffset.UTC).toLocalDate();
        for (int day = 0; day < days; day++) {
            LocalDate date = firstDay.plusDays(day);
            Map<String, Long> values = movementDays.getOrDefault(date, Map.of());
            timeline.add(Map.of(
                    "date", date.toString(),
                    "ENTRADA", values.getOrDefault("ENTRADA", 0L),
                    "SAIDA", values.getOrDefault("SAIDA", 0L),
                    "AJUSTE", values.getOrDefault("AJUSTE", 0L)));
        }
        return Map.of(
                "periodDays", days,
                "generatedAt", Instant.now().toString(),
                "totalItems", categories.values().stream().mapToLong(row -> number(row.get("itemCount"))).sum(),
                "totalQuantity", totalQuantity,
                "available", statuses.getOrDefault("DISPONIVEL", 0L),
                "lowStock", statuses.getOrDefault("ESTOQUE_BAIXO", 0L),
                "unavailable", statuses.getOrDefault("INDISPONIVEL", 0L),
                "statuses", statuses,
                "categories", List.copyOf(categories.values()),
                "movementTimeline", timeline);
    }

    private List<DocumentSnapshot> readAll(String collection) throws Exception {
        List<DocumentSnapshot> result = new ArrayList<>();
        Query query = firebase.firestore().collection(collection).orderBy("criadoEm", Query.Direction.ASCENDING);
        DocumentSnapshot cursor = null;
        while (true) {
            Query page = query.limit(500);
            if (cursor != null) {
                page = page.startAfter(cursor);
            }
            var snapshot = page.get().get(10, TimeUnit.SECONDS);
            result.addAll(snapshot.getDocuments());
            if (snapshot.size() < 500) {
                return result;
            }
            cursor = snapshot.getDocuments().get(snapshot.size() - 1);
        }
    }

    private List<DocumentSnapshot> readMovements(Timestamp start) throws Exception {
        List<DocumentSnapshot> result = new ArrayList<>();
        Query query = firebase.firestore().collection("stockMovements")
                .whereGreaterThanOrEqualTo("criadoEm", start)
                .orderBy("criadoEm", Query.Direction.ASCENDING);
        DocumentSnapshot cursor = null;
        while (true) {
            Query page = query.limit(500);
            if (cursor != null) {
                page = page.startAfter(cursor);
            }
            var snapshot = page.get().get(10, TimeUnit.SECONDS);
            result.addAll(snapshot.getDocuments());
            if (snapshot.size() < 500) {
                return result;
            }
            cursor = snapshot.getDocuments().get(snapshot.size() - 1);
        }
    }

    private long number(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private String string(Object value) {
        return value == null ? "" : value.toString();
    }
}
