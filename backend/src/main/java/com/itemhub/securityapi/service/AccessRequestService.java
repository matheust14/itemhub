package com.itemhub.securityapi.service;

import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Transaction;
import com.google.firebase.auth.FirebaseToken;
import com.google.cloud.firestore.FieldValue;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.dto.AccessRequestResponse;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.security.AppRole;
import com.itemhub.securityapi.security.FirebasePrincipal;
import com.itemhub.securityapi.security.Permission;
import com.itemhub.securityapi.security.PermissionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class AccessRequestService {
    private final FirebaseClientProvider firebase;
    private final AuditService audit;
    private final PermissionService permissions;
    private final TextSanitizer sanitizer;

    public AccessRequestService(
            FirebaseClientProvider firebase,
            AuditService audit,
            PermissionService permissions,
            TextSanitizer sanitizer) {
        this.firebase = firebase;
        this.audit = audit;
        this.permissions = permissions;
        this.sanitizer = sanitizer;
    }

    public AccessRequestResponse request(FirebasePrincipal actor, FirebaseToken token, HttpServletRequest request)
            throws Exception {
        var authUser = firebase.auth().getUser(actor.uid());
        String displayName = sanitizer.sanitize(firstNonBlank(authUser.getDisplayName(), token.getName(), actor.email()));
        String email = firstNonBlank(authUser.getEmail(), actor.email());
        String photoURL = firstNonBlank(authUser.getPhotoUrl(), String.valueOf(token.getClaims().getOrDefault("picture", "")));
        Object firebaseClaim = token.getClaims().get("firebase");
        String provider = firebaseClaim instanceof Map<?, ?> firebaseData
                && "google.com".equals(firebaseData.get("sign_in_provider")) ? "google" : "password";
        DocumentReference profileRef = firebase.firestore().collection("users").document(actor.uid());
        DocumentReference requestRef = firebase.firestore().collection("accessRequests").document(actor.uid());
        DocumentReference auditRef = audit.newDocument();
        DocumentReference notificationRef = firebase.firestore().collection("notifications").document();

        RequestResult result = firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot profileSnapshot = transaction.get(profileRef).get();
            DocumentSnapshot requestSnapshot = transaction.get(requestRef).get();
            Map<String, Object> profile = profileSnapshot.exists() ? profileSnapshot.getData() : Map.of();
            Map<String, Object> existing = requestSnapshot.exists() ? requestSnapshot.getData() : Map.of();
            String status = string(existing.getOrDefault("status", profile.get("status")));
            if ("APPROVED".equals(status)) {
                return new RequestResult("APPROVED");
            }
            if ("BLOCKED".equals(status) || "REMOVED".equals(status)
                    || Boolean.TRUE.equals(profile.get("removido"))
                    || (Boolean.FALSE.equals(profile.get("active")) && !"REJECTED".equals(status))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "account_unavailable",
                        "Esta conta não pode solicitar acesso.");
            }
            if ("PENDING".equals(status)) {
                return new RequestResult("PENDING");
            }
            int previousCount = number(existing.get("requestCount"), 0);
            if ("REJECTED".equals(status)) {
                if (previousCount >= 3) {
                    throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "request_limit",
                            "O limite de solicitações foi atingido. Entre em contato com um administrador.", 3600);
                }
                Object lastRequestAt = existing.get("lastRequestAt");
                if (lastRequestAt instanceof com.google.cloud.Timestamp timestamp
                        && Duration.between(timestamp.toDate().toInstant(), Instant.now()).toHours() < 24) {
                    throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "request_cooldown",
                            "Aguarde 24 horas antes de enviar uma nova solicitação.", 86400);
                }
            }
            int nextCount = previousCount + 1;
            Map<String, Object> accessRequest = Map.of(
                    "userId", actor.uid(), "displayName", displayName, "email", email, "photoURL", photoURL,
                    "provider", provider, "status", "PENDING", "requestedAt", FieldValue.serverTimestamp(),
                    "requestCount", nextCount, "lastRequestAt", FieldValue.serverTimestamp());
            transaction.set(requestRef, accessRequest);

            Map<String, Object> profileData = new java.util.HashMap<>();
            profileData.put("displayName", displayName);
            profileData.put("email", email);
            profileData.put("photoURL", photoURL);
            profileData.put("provider", provider);
            profileData.put("status", "PENDING");
            profileData.put("role", AppRole.from(profile.get("role")).name());
            profileData.put("active", true);
            profileData.put("requestedAt", FieldValue.serverTimestamp());
            profileData.put("ultimoAcessoEm", FieldValue.serverTimestamp());
            if (!profileSnapshot.exists()) {
                profileData.put("criadoEm", FieldValue.serverTimestamp());
            }
            transaction.set(profileRef, profileData, com.google.cloud.firestore.SetOptions.merge());
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "LOGIN_REQUEST", "AccessRequest",
                    actor.uid(), "Solicitou acesso ao ItemHub.", List.of(), request));
            transaction.set(notificationRef, Map.of(
                    "title", "Nova solicitação de acesso",
                    "message", displayName + " pediu acesso ao ItemHub.",
                    "type", "INFO",
                    "isRead", false,
                    "audience", "ADMIN",
                    "criadoPor", actor.uid(),
                    "criadoEm", FieldValue.serverTimestamp()));
            return new RequestResult("PENDING");
        }).get(5, TimeUnit.SECONDS);

        return new AccessRequestResponse(result.status(), null);
    }

    public void decide(FirebasePrincipal actor, String uid, String role, boolean approved, String note,
                       HttpServletRequest request) throws Exception {
        if (!uid.matches("[A-Za-z0-9_-]{1,128}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "invalid_user_id", "Informe um usuário válido.");
        }
        AppRole assignedRole = role == null || role.isBlank() ? AppRole.USER : AppRole.from(role);
        if (assignedRole == AppRole.SUPER_ADMIN
                || assignedRole.isAdmin() && !permissions.can(actor.role(), Permission.MANAGE_ADMINS)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "admin_role_restricted",
                    "Somente SUPER_ADMIN pode conceder papéis administrativos.");
        }
        DocumentReference profileRef = firebase.firestore().collection("users").document(uid);
        DocumentReference requestRef = firebase.firestore().collection("accessRequests").document(uid);
        DocumentReference auditRef = audit.newDocument();
        firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot requestSnapshot = transaction.get(requestRef).get();
            DocumentSnapshot profileSnapshot = transaction.get(profileRef).get();
            if (!requestSnapshot.exists() || !profileSnapshot.exists()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "request_not_found", "Solicitação não encontrada.");
            }
            Map<String, Object> accessRequest = requestSnapshot.getData();
            if (!"PENDING".equals(accessRequest.get("status"))) {
                throw new ApiException(HttpStatus.CONFLICT, "request_already_decided",
                        "Esta solicitação já foi analisada.");
            }
            String status = approved ? "APPROVED" : "REJECTED";
            String actorName = actor.displayName().isBlank() ? actor.email() : actor.displayName();
            transaction.update(requestRef, Map.of(
                    "status", status,
                    "decidedAt", FieldValue.serverTimestamp(),
                    "decidedBy", actor.uid(),
                    "decidedByName", actorName,
                    "decisionNote", sanitizer.sanitize(note)));
            transaction.update(profileRef, Map.of(
                    "status", status,
                    "role", approved ? assignedRole.name() : AppRole.VIEWER.name(),
                    "active", approved,
                    "decidedAt", FieldValue.serverTimestamp(),
                    "decidedBy", actor.uid(),
                    "decidedByName", actorName,
                    "rejectionReason", approved ? "" : sanitizer.sanitize(note)));
            audit.addToTransaction(transaction, auditRef, audit.event(actor,
                    approved ? "ACCESS_APPROVED" : "ACCESS_REJECTED", "User", uid,
                    (approved ? "Aprovou " : "Rejeitou ") + String.valueOf(accessRequest.get("displayName")) + ".",
                    List.of(Map.of("field", "status", "before", "PENDING", "after", status)), request));
            return null;
        }).get(5, TimeUnit.SECONDS);
        var target = firebase.auth().getUser(uid);
        Map<String, Object> claims = new java.util.HashMap<>();
        if (target.getCustomClaims() != null) {
            claims.putAll(target.getCustomClaims());
        }
        claims.put("role", approved ? assignedRole.name() : AppRole.VIEWER.name());
        claims.put("admin", approved && assignedRole.isAdmin());
        claims.put("approved", approved);
        claims.put("blocked", false);
        firebase.auth().setCustomUserClaims(uid, claims);
        firebase.auth().revokeRefreshTokens(uid);
        if (target.isDisabled() != !approved) {
            firebase.auth().updateUser(new com.google.firebase.auth.UserRecord.UpdateRequest(uid).setDisabled(!approved));
        }
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return "";
    }

    private String string(Object value) {
        return value == null ? "" : value.toString();
    }

    private int number(Object value, int fallback) {
        return value instanceof Number number ? number.intValue() : fallback;
    }

    private record RequestResult(String status) {
    }
}
