package com.itemhub.securityapi.service;

import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Query;
import com.google.cloud.firestore.Transaction;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.google.cloud.firestore.FieldValue;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.dto.AdminRequests;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.security.AppRole;
import com.itemhub.securityapi.security.FirebasePrincipal;
import com.itemhub.securityapi.security.Permission;
import com.itemhub.securityapi.security.PermissionService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
public class UserManagementService {
    private final FirebaseClientProvider firebase;
    private final AuditService audit;
    private final PermissionService permissions;

    public UserManagementService(
            FirebaseClientProvider firebase,
            AuditService audit,
            PermissionService permissions) {
        this.firebase = firebase;
        this.audit = audit;
        this.permissions = permissions;
    }

    public void changeRole(FirebasePrincipal actor, AdminRequests.RoleChange request, HttpServletRequest servletRequest)
            throws Exception {
        String targetUid = request.targetUid().trim();
        AppRole nextRole = AppRole.from(request.role());
        if (actor.uid().equals(targetUid)) {
            throw badRequest("self_role_change", "Você não pode alterar o próprio papel.");
        }
        UserRecord target = getTarget(targetUid);
        DocumentReference profileRef = firebase.firestore().collection("users").document(targetUid);
        DocumentReference lockRef = firebase.firestore().collection("system").document("admin-access-control");
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            transaction.get(lockRef).get();
            DocumentSnapshot snapshot = transaction.get(profileRef).get();
            if (!snapshot.exists()) {
                throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
            }
            Map<String, Object> profile = snapshot.getData();
            ensureActiveApproved(profile);
            AppRole previousRole = AppRole.from(profile.get("role"));
            if (previousRole == nextRole) {
                throw conflict("role_unchanged", "O usuário já possui este papel.");
            }
            if (previousRole == AppRole.SUPER_ADMIN || nextRole == AppRole.SUPER_ADMIN
                    || (previousRole.isAdmin() || nextRole.isAdmin())
                    && !permissions.can(actor.role(), Permission.MANAGE_ADMINS)) {
                throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode alterar papéis administrativos.");
            }
            if (previousRole == AppRole.ADMIN && nextRole != AppRole.ADMIN) {
                ensureAnotherAdminExists(transaction, targetUid);
            }

            transaction.set(lockRef, Map.of("updatedAt", FieldValue.serverTimestamp()), com.google.cloud.firestore.SetOptions.merge());
            transaction.update(profileRef, Map.of(
                    "role", nextRole.name(),
                    "active", true,
                    "papelAlteradoPor", actor.uid(),
                    "papelAlteradoPorNome", actorName(actor),
                    "papelAlteradoEm", FieldValue.serverTimestamp()));
            Map<String, String> change = Map.of("field", "role", "before", previousRole.name(), "after", nextRole.name());
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "ROLE_CHANGE", "User", targetUid,
                    "Alterou o papel de " + target.getDisplayName() + ".", List.of(change), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        updateClaims(targetUid, target, nextRole, false, true);
    }

    public void setBlocked(FirebasePrincipal actor, AdminRequests.BlockChange request, HttpServletRequest servletRequest)
            throws Exception {
        String uid = request.targetUid().trim();
        if (actor.uid().equals(uid)) {
            throw badRequest("self_block", "Você não pode bloquear a própria conta.");
        }
        UserRecord target = getTarget(uid);
        DocumentReference profileRef = firebase.firestore().collection("users").document(uid);
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(profileRef).get();
            if (!snapshot.exists()) {
                throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
            }
            Map<String, Object> profile = snapshot.getData();
            AppRole targetRole = AppRole.from(profile.get("role"));
            String currentStatus = String.valueOf(profile.getOrDefault("status", ""));
            if (request.blocked() && !"APPROVED".equals(currentStatus)
                    || !request.blocked() && !"BLOCKED".equals(currentStatus)) {
                throw conflict("invalid_status_transition",
                        request.blocked()
                                ? "Somente usuários aprovados podem ser bloqueados."
                                : "Somente usuários bloqueados podem ser desbloqueados.");
            }
            if (targetRole == AppRole.SUPER_ADMIN
                    || targetRole == AppRole.ADMIN && !permissions.can(actor.role(), Permission.MANAGE_ADMINS)) {
                throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode bloquear administradores.");
            }
            if (request.blocked() && targetRole == AppRole.ADMIN) {
                ensureAnotherAdminExists(transaction, uid);
            }
            String nextStatus = request.blocked() ? "BLOCKED" : "APPROVED";
            transaction.update(profileRef, Map.of(
                    "status", nextStatus,
                    "active", !request.blocked(),
                    "bloqueioAlteradoPor", actor.uid(),
                    "bloqueioAlteradoPorNome", actorName(actor),
                    "bloqueioAlteradoEm", FieldValue.serverTimestamp()));
            String action = request.blocked() ? "BLOCK" : "UNBLOCK";
            audit.addToTransaction(transaction, auditRef, audit.event(actor, action, "User", uid,
                    (request.blocked() ? "Bloqueou " : "Desbloqueou ") + target.getDisplayName() + ".",
                    List.of(Map.of("field", "active", "before", Boolean.toString(!request.blocked()),
                            "after", Boolean.toString(request.blocked()))), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        updateClaims(uid, target, AppRole.from(firebase.firestore().collection("users").document(uid)
                .get().get(5, TimeUnit.SECONDS).getString("role")), request.blocked(), !request.blocked());
    }

    public void removeUser(FirebasePrincipal actor, AdminRequests.UserRemoval request, HttpServletRequest servletRequest)
            throws Exception {
        String uid = request.targetUid().trim();
        if (actor.uid().equals(uid)) {
            throw badRequest("self_removal", "Você não pode remover o próprio acesso.");
        }
        UserRecord target = getTarget(uid);
        DocumentReference profileRef = firebase.firestore().collection("users").document(uid);
        DocumentReference auditRef = audit.newDocument();
        await(firebase.firestore().runTransaction(transaction -> {
            DocumentSnapshot snapshot = transaction.get(profileRef).get();
            if (!snapshot.exists()) {
                throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
            }
            AppRole targetRole = AppRole.from(snapshot.getString("role"));
            if (targetRole.isAdmin() && !permissions.can(actor.role(), Permission.MANAGE_ADMINS)) {
                throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode remover administradores.");
            }
            if (targetRole.isAdmin()) {
                ensureAnotherAdminExists(transaction, uid);
            }
            transaction.update(profileRef, Map.of(
                    "role", AppRole.VIEWER.name(),
                    "status", "REMOVED",
                    "active", false,
                    "removido", true,
                    "removidoPor", actor.uid(),
                    "removidoPorNome", actorName(actor),
                    "removidoEm", FieldValue.serverTimestamp()));
            audit.addToTransaction(transaction, auditRef, audit.event(actor, "USER_REMOVAL", "User", uid,
                    "Removeu o acesso de " + target.getDisplayName() + ".",
                    List.of(Map.of("field", "active", "before", "true", "after", "false")), servletRequest));
            return null;
        }).get(5, TimeUnit.SECONDS));
        firebase.auth().updateUser(new UserRecord.UpdateRequest(uid).setDisabled(true));
        firebase.auth().revokeRefreshTokens(uid);
        updateClaims(uid, target, AppRole.VIEWER, true, false);
    }

    private UserRecord getTarget(String uid) throws Exception {
        if (!uid.matches("[A-Za-z0-9_-]{1,128}")) {
            throw badRequest("invalid_user_id", "Informe um usuário válido.");
        }
        try {
            return firebase.auth().getUser(uid);
        } catch (FirebaseAuthException exception) {
            if ("USER_NOT_FOUND".equals(exception.getErrorCode())) {
                throw new ApiException(HttpStatus.NOT_FOUND, "user_not_found", "Usuário não encontrado.");
            }
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "firebase_unavailable",
                    "O serviço de usuários está temporariamente indisponível.");
        }
    }

    private void updateClaims(String uid, UserRecord target, AppRole role, boolean blocked, boolean active)
            throws FirebaseAuthException {
        var claims = new java.util.HashMap<String, Object>();
        if (target.getCustomClaims() != null) {
            claims.putAll(target.getCustomClaims());
        }
        claims.put("role", role.name());
        claims.put("admin", role.isAdmin());
        claims.put("blocked", blocked);
        claims.put("approved", active);
        firebase.auth().setCustomUserClaims(uid, claims);
        firebase.auth().revokeRefreshTokens(uid);
        if (target.isDisabled() != (!active || blocked)) {
            firebase.auth().updateUser(new UserRecord.UpdateRequest(uid).setDisabled(!active || blocked));
        }
    }

    private void ensureAnotherAdminExists(Transaction transaction, String excludedUid) throws Exception {
        Query activeAdmins = firebase.firestore().collection("users")
                .whereIn("role", List.of("ADMIN", "SUPER_ADMIN"))
                .whereEqualTo("active", true);
        var admins = transaction.get(activeAdmins).get();
        long count = admins.getDocuments().stream().filter(document -> !document.getId().equals(excludedUid))
                .filter(document -> "APPROVED".equals(document.getString("status")))
                .filter(document -> !Boolean.TRUE.equals(document.getBoolean("removido")))
                .count();
        if (count == 0) {
            throw conflict("last_admin", "Não é possível remover o último administrador ativo.");
        }
    }

    private void ensureActiveApproved(Map<String, Object> profile) {
        if (Boolean.FALSE.equals(profile.get("active")) || Boolean.TRUE.equals(profile.get("removido"))
                || !"APPROVED".equals(profile.get("status"))) {
            throw conflict("user_not_active", "O papel só pode ser alterado para uma conta aprovada e ativa.");
        }
    }

    private String actorName(FirebasePrincipal actor) {
        return actor.displayName().isBlank() ? actor.email() : actor.displayName();
    }

    private <T> T await(T completedResult) {
        return completedResult;
    }

    private ApiException badRequest(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    private ApiException forbidden(String code, String message) {
        return new ApiException(HttpStatus.FORBIDDEN, code, message);
    }

    private ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }
}
