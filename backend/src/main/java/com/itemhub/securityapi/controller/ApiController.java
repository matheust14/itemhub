package com.itemhub.securityapi.controller;

import com.google.firebase.auth.FirebaseToken;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.config.FirebaseClientProvider;
import com.itemhub.securityapi.dto.AccessRequestResponse;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.security.FirebasePrincipal;
import com.itemhub.securityapi.security.PermissionService;
import com.itemhub.securityapi.service.AccessRequestService;
import com.itemhub.securityapi.service.AuditQueryService;
import com.itemhub.securityapi.service.DashboardService;
import com.itemhub.securityapi.service.InventoryService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.RequestPart;
import com.itemhub.securityapi.dto.AdminRequests;
import com.itemhub.securityapi.dto.AuditExportRequest;
import com.itemhub.securityapi.dto.ItemRequest;
import com.itemhub.securityapi.dto.StockMovementRequest;
import com.itemhub.securityapi.dto.TaxonomyRequest;
import com.itemhub.securityapi.service.StorageService;
import com.itemhub.securityapi.service.UserManagementService;

import java.util.Map;

@RestController
@RequestMapping("/api")
@Validated
public class ApiController {
    private final AccessRequestService accessRequests;
    private final UserManagementService users;
    private final InventoryService inventory;
    private final StorageService storage;
    private final DashboardService dashboard;
    private final AuditQueryService auditQuery;
    private final AuditService audit;
    private final FirebaseClientProvider firebase;

    public ApiController(
            AccessRequestService accessRequests,
            UserManagementService users,
            InventoryService inventory,
            StorageService storage,
            DashboardService dashboard,
            AuditQueryService auditQuery,
            AuditService audit,
            FirebaseClientProvider firebase) {
        this.accessRequests = accessRequests;
        this.users = users;
        this.inventory = inventory;
        this.storage = storage;
        this.dashboard = dashboard;
        this.auditQuery = auditQuery;
        this.audit = audit;
        this.firebase = firebase;
    }

    @GetMapping("/auth/me")
    public Map<String, Object> currentUser(@AuthenticationPrincipal FirebasePrincipal principal) {
        return Map.of("uid", principal.uid(), "email", principal.email(), "role", principal.role().name(),
                "status", principal.status(), "approved", principal.approved());
    }

    @PostMapping("/request-access")
    public AccessRequestResponse requestAccess(
            @AuthenticationPrincipal FirebasePrincipal principal,
            HttpServletRequest request) throws Exception {
        String authorization = request.getHeader("Authorization");
        String tokenValue = authorization.replaceFirst("(?i)^Bearer\\s+", "");
        FirebaseToken token = firebase.auth().verifyIdToken(tokenValue, true);
        return accessRequests.request(principal, token, request);
    }

    @PostMapping("/login-event")
    @PreAuthorize("@permissionService.has(authentication, 'VIEW')")
    public Map<String, Object> loginEvent(
            @AuthenticationPrincipal FirebasePrincipal principal,
            HttpServletRequest request) throws Exception {
        var profileRef = firebase.firestore().collection("users").document(principal.uid());
        profileRef.update("ultimoAcessoEm", com.google.cloud.firestore.FieldValue.serverTimestamp()).get();
        audit.append(audit.event(principal, "LOGIN", "User", principal.uid(),
                "Entrou no ItemHub.", java.util.List.of(), request));
        return Map.of("ok", true);
    }

    @PostMapping("/set-role")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_PERMISSIONS')")
    public Map<String, Object> setRole(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AdminRequests.RoleChange body,
            HttpServletRequest request) throws Exception {
        users.changeRole(principal, body, request);
        return Map.of("ok", true, "role", body.role());
    }

    @PostMapping("/set-blocked")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_PERMISSIONS')")
    public Map<String, Object> setBlocked(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AdminRequests.BlockChange body,
            HttpServletRequest request) throws Exception {
        users.setBlocked(principal, body, request);
        return Map.of("ok", true);
    }

    @PostMapping("/remove-user")
    @PreAuthorize("@permissionService.has(authentication, 'REMOVE_USERS')")
    public Map<String, Object> removeUser(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AdminRequests.UserRemoval body,
            HttpServletRequest request) throws Exception {
        users.removeUser(principal, body, request);
        return Map.of("ok", true);
    }

    @PostMapping("/approve-access")
    @PreAuthorize("@permissionService.has(authentication, 'APPROVE_USERS')")
    public Map<String, Object> approve(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AdminRequests.AccessDecision body,
            HttpServletRequest request) throws Exception {
        accessRequests.decide(principal, body.userId(), body.role(), true, body.note(), request);
        return Map.of("ok", true, "alreadyDecided", false,
                "decidedByName", principal.displayName().isBlank() ? principal.email() : principal.displayName());
    }

    @PostMapping("/reject-access")
    @PreAuthorize("@permissionService.has(authentication, 'APPROVE_USERS')")
    public Map<String, Object> reject(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AdminRequests.AccessDecision body,
            HttpServletRequest request) throws Exception {
        accessRequests.decide(principal, body.userId(), null, false, body.note(), request);
        return Map.of("ok", true, "alreadyDecided", false,
                "decidedByName", principal.displayName().isBlank() ? principal.email() : principal.displayName());
    }

    @PostMapping("/clear-audit-logs")
    @PreAuthorize("@permissionService.has(authentication, 'CLEAR_AUDIT')")
    public void clearAuditLogs() {
        throw new ApiException(HttpStatus.CONFLICT, "audit_append_only",
                "A auditoria é imutável e não pode ser apagada. Exporte os registros e aplique retenção no armazenamento.");
    }

    @PostMapping("/admin/reset")
    @PreAuthorize("hasAuthority('ROLE_SUPER_ADMIN')")
    public Map<String, Object> reset(
            @AuthenticationPrincipal FirebasePrincipal principal,
            HttpServletRequest request) throws Exception {
        inventory.resetOperationalData(principal, request);
        return Map.of("ok", true);
    }

    @GetMapping("/admin/audit")
    @PreAuthorize("@permissionService.has(authentication, 'VIEW_AUDIT')")
    public Map<String, Object> auditPage(
            @RequestParam(defaultValue = "50") @Min(1) @Max(100) int pageSize,
            @RequestParam(required = false) @Size(max = 128) String cursor,
            @RequestParam(required = false) @Size(max = 60) String action,
            @RequestParam(required = false) @Size(max = 60) String entity,
            @RequestParam(required = false) @Size(max = 128) String userId,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) throws Exception {
        return auditQuery.page(pageSize, cursor, action, entity, userId, from, to);
    }

    @PostMapping("/audit/export")
    @PreAuthorize("@permissionService.has(authentication, 'VIEW_AUDIT')")
    public Map<String, Object> auditExport(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody AuditExportRequest body,
            HttpServletRequest request) throws Exception {
        audit.append(audit.event(principal, "EXPORT", "AuditLog", "",
                "Exportou " + body.count() + " registros em relatório.", java.util.List.of(), request));
        return Map.of("ok", true);
    }

    @GetMapping("/dashboard")
    @PreAuthorize("@permissionService.has(authentication, 'VIEW')")
    public Map<String, Object> dashboard(
            @RequestParam(defaultValue = "30") @Min(1) @Max(365) int days,
            @RequestParam(required = false) @Size(max = 128) String categoryId) throws Exception {
        return dashboard.summarize(days, categoryId);
    }

    @GetMapping("/reports/inventory")
    @PreAuthorize("@permissionService.has(authentication, 'VIEW')")
    public Map<String, Object> inventoryReport(
            @RequestParam(defaultValue = "100") @Min(1) @Max(100) int pageSize,
            @RequestParam(required = false) @Size(max = 128) String cursor,
            @AuthenticationPrincipal FirebasePrincipal principal,
            HttpServletRequest request) throws Exception {
        Map<String, Object> result = inventory.inventoryReport(pageSize, cursor);
        audit.append(audit.event(principal, "EXPORT", "InventoryReport", "",
                "Gerou uma página do relatório de inventário.", java.util.List.of(), request));
        return result;
    }

    @PostMapping("/items")
    @PreAuthorize("@permissionService.has(authentication, 'CREATE')")
    public Map<String, Object> createItem(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody ItemRequest body,
            HttpServletRequest request) throws Exception {
        return inventory.createItem(principal, body, request);
    }

    @PutMapping("/items/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'EDIT')")
    public Map<String, Object> updateItem(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @PathVariable String id,
            @Valid @RequestBody ItemRequest body,
            HttpServletRequest request) throws Exception {
        return inventory.updateItem(principal, id, body, request);
    }

    @DeleteMapping("/items/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'DELETE')")
    public Map<String, Object> deleteItem(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @PathVariable String id,
            HttpServletRequest request) throws Exception {
        inventory.deleteItem(principal, id, request);
        return Map.of("ok", true);
    }

    @PostMapping("/items/{id}/movements")
    @PreAuthorize("@permissionService.has(authentication, 'EDIT')")
    public Map<String, Object> createMovement(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @PathVariable String id,
            @Valid @RequestBody StockMovementRequest body,
            HttpServletRequest request) throws Exception {
        return inventory.registerMovement(principal, id, body, request);
    }

    @PostMapping("/items/{id}/image")
    @PreAuthorize("@permissionService.has(authentication, 'CREATE') or @permissionService.has(authentication, 'EDIT')")
    public Map<String, Object> uploadItemImage(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @PathVariable String id,
            @RequestPart("file") MultipartFile file) throws Exception {
        return Map.of("url", storage.uploadItemImage(principal, id, file));
    }

    @PostMapping("/categories")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> createCategory(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody TaxonomyRequest body,
            HttpServletRequest request) throws Exception {
        return inventory.addTaxonomy(principal, "categories", body, request);
    }

    @PutMapping("/categories/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> updateCategory(
            @AuthenticationPrincipal FirebasePrincipal principal, @PathVariable String id,
            @Valid @RequestBody TaxonomyRequest body, HttpServletRequest request) throws Exception {
        return inventory.renameTaxonomy(principal, "categories", id, body, request);
    }

    @DeleteMapping("/categories/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> deleteCategory(
            @AuthenticationPrincipal FirebasePrincipal principal, @PathVariable String id,
            HttpServletRequest request) throws Exception {
        inventory.deleteTaxonomy(principal, "categories", id, request);
        return Map.of("ok", true);
    }

    @PostMapping("/locations")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> createLocation(
            @AuthenticationPrincipal FirebasePrincipal principal,
            @Valid @RequestBody TaxonomyRequest body,
            HttpServletRequest request) throws Exception {
        return inventory.addTaxonomy(principal, "locations", body, request);
    }

    @PutMapping("/locations/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> updateLocation(
            @AuthenticationPrincipal FirebasePrincipal principal, @PathVariable String id,
            @Valid @RequestBody TaxonomyRequest body, HttpServletRequest request) throws Exception {
        return inventory.renameTaxonomy(principal, "locations", id, body, request);
    }

    @DeleteMapping("/locations/{id}")
    @PreAuthorize("@permissionService.has(authentication, 'MANAGE_TAXONOMY')")
    public Map<String, Object> deleteLocation(
            @AuthenticationPrincipal FirebasePrincipal principal, @PathVariable String id,
            HttpServletRequest request) throws Exception {
        inventory.deleteTaxonomy(principal, "locations", id, request);
        return Map.of("ok", true);
    }

    @GetMapping("/users/{uid}")
    @PreAuthorize("#uid == authentication.principal.uid or @permissionService.has(authentication, 'MANAGE_PERMISSIONS')")
    public Map<String, Object> getUserProfile(@PathVariable String uid) throws Exception {
        var snapshot = firebase.firestore().collection("users").document(uid).get().get();
        if (!snapshot.exists()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "user_not_found", "Usuário não encontrado.");
        }
        Map<String, Object> safe = new java.util.HashMap<>();
        safe.put("uid", uid);
        safe.put("displayName", snapshot.getString("displayName"));
        safe.put("email", snapshot.getString("email"));
        safe.put("role", snapshot.getString("role"));
        safe.put("status", snapshot.getString("status"));
        safe.put("active", snapshot.getBoolean("active"));
        return safe;
    }
}
