package com.itemhub.securityapi.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.Query;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.SetOptions;
import com.google.cloud.firestore.Transaction;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.dto.ItemRequest;
import com.itemhub.securityapi.dto.StockMovementRequest;
import com.itemhub.securityapi.dto.TaxonomyRequest;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.security.AppRole;
import com.itemhub.securityapi.security.FirebasePrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Service
public class InventoryService {
    private static final long MAX_QUANTITY = 1_000_000_000L;
    private final FirebaseClientProvider firebase;
    private final AuditService audit;
    private final TextSanitizer sanitizer;

    public InventoryService(FirebaseClientProvider firebase, AuditService audit, TextSanitizer sanitizer) {
        this.firebase = firebase;
        this.audit = audit;
        this.sanitizer = sanitizer;
    }

    public Map<String, Object> createItem(FirebasePrincipal actor, ItemRequest request, HttpServletRequest servletRequest)
            throws Exception {
        validateItem(request);
        String id = request.id() == null || request.id().isBlank()
                ? firebase.firestore().collection("items").document().getId() : request.id().trim();
        validateId(id);
        DocumentReference itemRef = firebase.firestore().collection("items").document(id);
        DocumentReference categoryRef = firebase.firestore().collection("categories").document(request.categoryId());
        DocumentReference locationRef = firebase.firestore().collection("locations").document(request.locationId());
        DocumentReference auditRef = audit.newDocument();
        String actorName = actorName(actor);

        await(firebase.firestore().runTransaction(transaction -> {
            if (transaction.get(itemRef).get().exists()) {
                throw new ApiException(HttpStatus.CONFLICT, "item_exists", "Já existe um item com este identificador.");
            }
            DocumentSnapshot category = transaction.get(categoryRef).get();
            DocumentSnapshot location = transaction.get(locationRef).get();
            if (!category.exists() || !location.exists()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_taxonomy",
                        "Selecione uma categoria e uma estante válidas.");
            }
            Map<String, Object> item = itemFields(request, actor, actorName, category.getString("nome"),
                    location.getString("nome"), true);
            transaction.set(itemRef, item);
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "CREATE", "Item", id,
                    "Criou \"" + request.name().trim() + "\" (" + request.code().trim() + ").", List.of(), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        return getItem(id);
    }

    public Map<String, Object> updateItem(
            FirebasePrincipal actor,
            String id,
            ItemRequest request,
            HttpServletRequest servletRequest) throws Exception {
        validateItem(request);
        validateId(id);
        DocumentReference itemRef = firebase.firestore().collection("items").document(id);
        DocumentReference categoryRef = firebase.firestore().collection("categories").document(request.categoryId());
        DocumentReference locationRef = firebase.firestore().collection("locations").document(request.locationId());
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot previousSnapshot = transaction.get(itemRef).get();
            if (!previousSnapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "item_not_found", "Item não encontrado.");
            }
            Map<String, Object> previous = previousSnapshot.getData();
            if (request.expectedRevision() != null && !request.expectedRevision().isBlank()
                    && !revisionMatches(previousSnapshot.getTimestamp("atualizadoEm"), request.expectedRevision())) {
                throw new ApiException(HttpStatus.CONFLICT, "stale_item",
                        "Este item foi alterado por outra pessoa. Reabra o formulário antes de salvar.");
            }
            DocumentSnapshot category = transaction.get(categoryRef).get();
            DocumentSnapshot location = transaction.get(locationRef).get();
            if (!category.exists() || !location.exists()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_taxonomy",
                        "Selecione uma categoria e uma estante válidas.");
            }
            Map<String, Object> item = itemFields(request, actor, actorName(actor), category.getString("nome"),
                    location.getString("nome"), false);
            item.put("criadoPor", previous.getOrDefault("criadoPor", ""));
            item.put("criadoPorNome", previous.getOrDefault("criadoPorNome", ""));
            item.put("criadoEm", previous.getOrDefault("criadoEm", FieldValue.serverTimestamp()));
            transaction.set(itemRef, item, SetOptions.merge());
            List<Map<String, String>> changes = itemChanges(previous, item);
            if (!changes.isEmpty()) {
                audit.addToTransaction(transaction, auditRef, audit.event(actor, "UPDATE", "Item", id,
                        "Editou \"" + request.name().trim() + "\" (" + request.code().trim() + ").",
                        changes, servletRequest));
            }
            return null;
        }).get(5, TimeUnit.SECONDS));
        return getItem(id);
    }

    public void deleteItem(FirebasePrincipal actor, String id, HttpServletRequest servletRequest) throws Exception {
        validateId(id);
        DocumentReference itemRef = firebase.firestore().collection("items").document(id);
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(itemRef).get();
            if (!snapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "item_not_found", "Item não encontrado.");
            }
            String name = snapshot.getString("nome");
            transaction.delete(itemRef);
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "DELETE", "Item", id,
                    "Excluiu \"" + (name == null ? id : name) + "\".", List.of(), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
    }

    public Map<String, Object> registerMovement(
            FirebasePrincipal actor,
            String itemId,
            StockMovementRequest request,
            HttpServletRequest servletRequest) throws Exception {
        validateId(itemId);
        validateMovement(request);
        DocumentReference itemRef = firebase.firestore().collection("items").document(itemId);
        DocumentReference movementRef = firebase.firestore().collection("stockMovements").document();
        DocumentReference auditRef = audit.newDocument();
        Map<String, Object> response = await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(itemRef).get();
            if (!snapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "item_not_found", "Item não encontrado.");
            }
            Map<String, Object> item = snapshot.getData();
            long previous = number(item.get("quantidade"));
            long quantity = request.quantity();
            long next = switch (request.type()) {
                case ENTRADA -> previous + quantity;
                case SAIDA -> previous - quantity;
                case AJUSTE -> quantity;
            };
            if (next < 0) {
                throw new ApiException(HttpStatus.CONFLICT, "insufficient_stock",
                        "A saída não pode ser maior que o saldo disponível.");
            }
            if (next > MAX_QUANTITY) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "quantity_too_large",
                        "O saldo excede o limite permitido.");
            }
            String name = String.valueOf(item.getOrDefault("nome", "Item"));
            String unit = String.valueOf(item.getOrDefault("unidade", "exemplares"));
            long minimum = number(item.get("quantidadeMinima"));
            Instant now = Instant.now();
            Map<String, Object> updated = Map.of(
                    "quantidade", next,
                    "status", status(next, minimum, item.get("status")),
                    "atualizadoPor", actor.uid(),
                    "atualizadoPorNome", actorName(actor),
                    "atualizadoEm", FieldValue.serverTimestamp());
            transaction.update(itemRef, updated);
            Map<String, Object> movement = Map.of(
                    "itemId", itemId,
                    "itemName", name,
                    "quantity", quantity,
                    "prevQuantity", previous,
                    "nextQuantity", next,
                    "type", request.type().name(),
                    "reason", sanitizer.sanitize(request.reason()),
                    "criadoPor", actor.uid(),
                    "userName", actorName(actor),
                    "criadoEm", FieldValue.serverTimestamp());
            transaction.set(movementRef, movement);
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "STOCK_MOVEMENT", "StockMovement",
                    movementRef.getId(), request.type() + " de " + quantity + " em \"" + name + "\".",
                    List.of(), servletRequest));
            if (next <= 0 || next <= minimum) {
                String title = next <= 0 ? "Estoque zerado" : "Estoque baixo";
                String message = next <= 0 ? "\"" + name + "\" está sem exemplares."
                        : "\"" + name + "\" chegou a " + next + " " + unit + " (mínimo " + minimum + ").";
                transaction.set(firebase.firestore().collection("notifications").document(), Map.of(
                        "title", title, "message", message, "type", next <= 0 ? "CRITICAL" : "WARNING",
                        "isRead", false, "audience", "ALL", "criadoPor", actor.uid(),
                        "criadoEm", FieldValue.serverTimestamp()));
            }
            Map<String, Object> movementResponse = new java.util.LinkedHashMap<>();
            movementResponse.put("id", movementRef.getId());
            movementResponse.put("itemId", itemId);
            movementResponse.put("itemName", name);
            movementResponse.put("quantity", quantity);
            movementResponse.put("prevQuantity", previous);
            movementResponse.put("nextQuantity", next);
            movementResponse.put("type", request.type().name());
            movementResponse.put("reason", sanitizer.sanitize(request.reason()));
            movementResponse.put("userId", actor.uid());
            movementResponse.put("userName", actorName(actor));
            movementResponse.put("createdAt", now.toString());
            movementResponse.put("unit", unit);
            movementResponse.put("minQuantity", minimum);
            return movementResponse;
        }).get(5, TimeUnit.SECONDS));
        return response;
    }

    public Map<String, Object> addTaxonomy(
            FirebasePrincipal actor, String kind, TaxonomyRequest request, HttpServletRequest servletRequest)
            throws Exception {
        CollectionReference collection = taxonomyCollection(kind);
        String name = validateTaxonomyName(request.name());
        String normalized = normalize(name);
        var existing = collection.whereEqualTo("nomeNormalizado", normalized).limit(1).get().get();
        if (!existing.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "taxonomy_exists", "Já existe um registro com este nome.");
        }
        DocumentReference reference = collection.document();
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            transaction.set(reference, Map.of(
                    "nome", name, "nomeNormalizado", normalized, "criadoPor", actor.uid(),
                    "criadoPorNome", actorName(actor), "atualizadoPor", actor.uid(),
                    "atualizadoPorNome", actorName(actor), "criadoEm", FieldValue.serverTimestamp(),
                    "atualizadoEm", FieldValue.serverTimestamp()));
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "CREATE", entity(kind),
                    reference.getId(), "Criou \"" + name + "\".", List.of(), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        return Map.of("id", reference.getId(), "name", name);
    }

    public Map<String, Object> renameTaxonomy(
            FirebasePrincipal actor, String kind, String id, TaxonomyRequest request, HttpServletRequest servletRequest)
            throws Exception {
        validateId(id);
        String name = validateTaxonomyName(request.name());
        CollectionReference collection = taxonomyCollection(kind);
        DocumentReference reference = collection.document(id);
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(reference).get();
            if (!snapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "taxonomy_not_found", "Registro não encontrado.");
            }
            String normalized = normalize(name);
            transaction.update(reference, Map.of(
                    "nome", name, "nomeNormalizado", normalized, "atualizadoPor", actor.uid(),
                    "atualizadoPorNome", actorName(actor), "atualizadoEm", FieldValue.serverTimestamp()));
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "UPDATE", entity(kind), id,
                    "Renomeou para \"" + name + "\".",
                    List.of(Map.of("field", "name", "before", String.valueOf(snapshot.get("nome")), "after", name)),
                    servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        return Map.of("id", id, "name", name);
    }

    public void deleteTaxonomy(
            FirebasePrincipal actor, String kind, String id, HttpServletRequest servletRequest) throws Exception {
        validateId(id);
        String field = "categories".equals(kind) ? "categoriaId" : "localizacaoId";
        CollectionReference taxonomy = taxonomyCollection(kind);
        DocumentReference reference = taxonomy.document(id);
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(reference).get();
            if (!snapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "taxonomy_not_found", "Registro não encontrado.");
            }
            Query uses = firebase.firestore().collection("items").whereEqualTo(field, id).limit(1);
            if (!transaction.get(uses).get().isEmpty()) {
                throw new ApiException(HttpStatus.CONFLICT, "taxonomy_in_use",
                        "Não é possível excluir: existem itens vinculados a este registro.");
            }
            transaction.delete(reference);
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "DELETE", entity(kind), id,
                    "Excluiu \"" + String.valueOf(snapshot.get("nome")) + "\".", List.of(), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
    }

    public Map<String, Object> getItem(String id) throws Exception {
        DocumentSnapshot snapshot = firebase.firestore().collection("items").document(id).get().get(5, TimeUnit.SECONDS);
        if (!snapshot.exists()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "item_not_found", "Item não encontrado.");
        }
        Map<String, Object> data = snapshot.getData();
        long quantity = number(data.get("quantidade"));
        long minimum = number(data.get("quantidadeMinima"));
        Map<String, Object> response = new HashMap<>();
        response.put("id", id);
        response.put("name", data.getOrDefault("nome", ""));
        response.put("code", data.getOrDefault("code", ""));
        response.put("description", data.getOrDefault("descricao", ""));
        response.put("categoryId", data.getOrDefault("categoriaId", ""));
        response.put("category", Map.of("id", data.getOrDefault("categoriaId", ""),
                "name", data.getOrDefault("categoria", "Geral")));
        response.put("locationId", data.getOrDefault("localizacaoId", ""));
        response.put("location", Map.of("id", data.getOrDefault("localizacaoId", ""),
                "name", data.getOrDefault("localizacao", "Estante")));
        response.put("quantity", quantity);
        response.put("minQuantity", minimum);
        response.put("unit", data.getOrDefault("unidade", "exemplares"));
        response.put("status", status(quantity, minimum, data.get("status")));
        response.put("price", data.get("preco"));
        response.put("supplier", data.getOrDefault("fornecedor", ""));
        response.put("imageUrl", data.getOrDefault("imagemUrl", ""));
        response.put("createdBy", data.getOrDefault("criadoPor", ""));
        response.put("createdByName", data.getOrDefault("criadoPorNome", ""));
        response.put("updatedBy", data.getOrDefault("atualizadoPor", ""));
        response.put("updatedByName", data.getOrDefault("atualizadoPorNome", ""));
        response.put("updatedAt", iso(data.get("atualizadoEm")));
        Timestamp revision = snapshot.getTimestamp("atualizadoEm");
        response.put("revision", revision == null ? "" : revision.getSeconds() + ":" + revision.getNanos());
        response.put("createdAt", iso(data.get("criadoEm")));
        return response;
    }

    public void resetOperationalData(FirebasePrincipal actor, HttpServletRequest servletRequest) throws Exception {
        audit.append(audit.event(actor, "RESET", "Sistema", "", "Redefiniu os dados operacionais do sistema.",
                List.of(), servletRequest));
        for (String collectionName : List.of("items", "stockMovements", "categories", "locations", "notifications")) {
            CollectionReference collection = firebase.firestore().collection(collectionName);
            while (true) {
                var page = collection.limit(400).get().get(10, TimeUnit.SECONDS);
                if (page.isEmpty()) {
                    break;
                }
                var batch = firebase.firestore().batch();
                page.getDocuments().forEach(document -> batch.delete(document.getReference()));
                batch.commit().get(10, TimeUnit.SECONDS);
                if (page.size() < 400) {
                    break;
                }
            }
        }
    }

    public Map<String, Object> inventoryReport(int pageSize, String cursor) throws Exception {
        if (pageSize < 1 || pageSize > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_page_size",
                    "O tamanho da página deve estar entre 1 e 100.");
        }
        Query query = firebase.firestore().collection("items")
                .orderBy("criadoEm", Query.Direction.DESCENDING);
        if (cursor != null && !cursor.isBlank()) {
            DocumentSnapshot cursorSnapshot = firebase.firestore().collection("items").document(cursor)
                    .get().get(5, TimeUnit.SECONDS);
            if (!cursorSnapshot.exists()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_cursor", "Cursor de paginação inválido.");
            }
            query = query.startAfter(cursorSnapshot);
        }
        var snapshot = query.limit(pageSize + 1).get().get(10, TimeUnit.SECONDS);
        List<Map<String, Object>> rows = snapshot.getDocuments().stream().limit(pageSize)
                .map(document -> {
                    try {
                        return getItem(document.getId());
                    } catch (Exception exception) {
                        throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "firebase_unavailable",
                                "O relatório está temporariamente indisponível.");
                    }
                }).toList();
        String nextCursor = snapshot.size() > pageSize
                ? snapshot.getDocuments().get(pageSize - 1).getId() : "";
        return Map.of("items", rows, "nextCursor", nextCursor, "hasMore", snapshot.size() > pageSize);
    }

    private Map<String, Object> itemFields(
            ItemRequest request, FirebasePrincipal actor, String actorName, String categoryName,
            String locationName, boolean create) {
        long quantity = request.quantity();
        long minimum = request.minQuantity();
        Map<String, Object> data = new HashMap<>();
        data.put("nome", sanitizer.sanitize(request.name()));
        data.put("nomeNormalizado", normalize(request.name()));
        data.put("descricao", sanitizer.sanitize(request.description()));
        data.put("categoria", categoryName == null ? "Geral" : categoryName);
        data.put("categoriaId", request.categoryId());
        data.put("localizacao", locationName == null ? "Estante" : locationName);
        data.put("localizacaoId", request.locationId());
        data.put("preco", request.price() == null ? null : request.price().doubleValue());
        data.put("quantidade", quantity);
        data.put("quantidadeMinima", minimum);
        data.put("unidade", sanitizer.sanitize(request.unit()));
        data.put("fornecedor", sanitizer.sanitize(request.supplier()));
        data.put("code", request.code().trim());
        data.put("status", status(quantity, minimum, null));
        data.put("imagemUrl", validateImageUrl(request.imageUrl()));
        data.put("atualizadoPor", actor.uid());
        data.put("atualizadoPorNome", actorName);
        data.put("atualizadoEm", FieldValue.serverTimestamp());
        if (create) {
            data.put("criadoPor", actor.uid());
            data.put("criadoPorNome", actorName);
            data.put("criadoEm", FieldValue.serverTimestamp());
        }
        return data;
    }

    private List<Map<String, String>> itemChanges(Map<String, Object> previous, Map<String, Object> next) {
        Map<String, String> fields = Map.ofEntries(
                Map.entry("nome", "name"), Map.entry("code", "code"), Map.entry("descricao", "description"),
                Map.entry("categoriaId", "categoryId"), Map.entry("localizacaoId", "locationId"),
                Map.entry("quantidade", "quantity"), Map.entry("quantidadeMinima", "minQuantity"),
                Map.entry("unidade", "unit"), Map.entry("fornecedor", "supplier"),
                Map.entry("preco", "price"), Map.entry("imagemUrl", "imageUrl"));
        List<Map<String, String>> changes = new ArrayList<>();
        fields.forEach((source, field) -> {
            Object before = previous.get(source);
            Object after = next.get(source);
            if (!java.util.Objects.equals(before, after)) {
                changes.add(Map.of("field", field, "before", displayValue(field, before),
                        "after", displayValue(field, after)));
            }
        });
        return changes;
    }

    private String displayValue(String field, Object value) {
        if ("description".equals(field)) {
            return value == null || value.toString().isBlank() ? "Vazia" : "Preenchida";
        }
        return value == null ? "" : value.toString();
    }

    private void validateItem(ItemRequest request) {
        if (request.quantity() > MAX_QUANTITY || request.minQuantity() > MAX_QUANTITY) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_quantity", "Quantidade fora do limite permitido.");
        }
        if (request.price() != null && request.price().compareTo(BigDecimal.valueOf(1_000_000_000_000L)) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_price", "Preço fora do limite permitido.");
        }
    }

    private void validateMovement(StockMovementRequest request) {
        if (request.quantity() > MAX_QUANTITY
                || request.type() != StockMovementRequest.MovementType.AJUSTE && request.quantity() == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_quantity",
                    "Informe uma quantidade válida para a movimentação.");
        }
    }

    private String validateImageUrl(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            URI uri = URI.create(value);
            if (!"https".equals(uri.getScheme()) || !"firebasestorage.googleapis.com".equals(uri.getHost())) {
                throw new IllegalArgumentException();
            }
            return value;
        } catch (IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_image_url",
                    "A imagem precisa estar armazenada no Firebase Storage.");
        }
    }

    private CollectionReference taxonomyCollection(String kind) {
        if (!"categories".equals(kind) && !"locations".equals(kind)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "taxonomy_not_found", "Tipo de registro inválido.");
        }
        return firebase.firestore().collection(kind);
    }

    private String validateTaxonomyName(String value) {
        String name = sanitizer.sanitize(value);
        if (name.isBlank() || name.length() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_name", "O nome deve ter entre 1 e 100 caracteres.");
        }
        return name;
    }

    private String normalize(String value) {
        return java.text.Normalizer.normalize(value.trim().toLowerCase(java.util.Locale.forLanguageTag("pt-BR")),
                java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    private String status(long quantity, long minimum, Object existingStatus) {
        if ("INATIVO".equals(existingStatus)) {
            return "INATIVO";
        }
        if (quantity <= 0) {
            return "INDISPONIVEL";
        }
        return quantity <= minimum ? "ESTOQUE_BAIXO" : "DISPONIVEL";
    }

    private long number(Object value) {
        return value instanceof Number number ? number.longValue() : 0L;
    }

    private boolean revisionMatches(Timestamp timestamp, String expected) {
        if (timestamp == null) {
            return false;
        }
        return (timestamp.getSeconds() + ":" + timestamp.getNanos()).equals(expected);
    }

    private String iso(Object value) {
        if (value instanceof Timestamp timestamp) {
            return timestamp.toDate().toInstant().toString();
        }
        if (value instanceof java.util.Date date) {
            return date.toInstant().toString();
        }
        return "";
    }

    private String actorName(FirebasePrincipal actor) {
        return actor.displayName().isBlank() ? actor.email() : actor.displayName();
    }

    private String entity(String kind) {
        return "categories".equals(kind) ? "Categoria" : "Estante";
    }

    private void validateId(String id) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,128}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_id", "Identificador inválido.");
        }
    }

    private <T> T await(T completedResult) {
        return completedResult;
    }
}
