package com.itemhub.securityapi.security;

import com.itemhub.securityapi.service.TextSanitizer;
import com.itemhub.securityapi.dto.AdminRequests;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.exception.ApiException;
import com.itemhub.securityapi.service.UserManagementService;
import jakarta.validation.Validation;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class AuthorizationTests {
    private final PermissionService permissions = new PermissionService();

    @Test
    void viewerCanReadButCannotChangeInventory() {
        var authentication = authentication(AppRole.VIEWER);

        assertTrue(permissions.has(authentication, "VIEW"));
        assertFalse(permissions.has(authentication, "CREATE"));
        assertFalse(permissions.has(authentication, "EDIT"));
        assertFalse(permissions.has(authentication, "DELETE"));
    }

    @Test
    void userCannotAccessAdministrativePermissions() {
        var authentication = authentication(AppRole.USER);

        assertTrue(permissions.has(authentication, "CREATE"));
        assertFalse(permissions.has(authentication, "APPROVE_USERS"));
        assertFalse(permissions.has(authentication, "VIEW_AUDIT"));
        assertFalse(permissions.has(authentication, "MANAGE_PERMISSIONS"));
    }

    @Test
    void sanitizerRemovesExecutableMarkupAndPreservesSafeFormatting() {
        String cleaned = new TextSanitizer().sanitize("<script>alert(1)</script><b>Item</b>");

        assertFalse(cleaned.contains("<script"));
        assertTrue(cleaned.contains("<b>Item</b>"));
    }

    @Test
    void roleChangeRejectsUnknownRoles() {
        var validatorFactory = Validation.buildDefaultValidatorFactory();
        try {
            var violations = validatorFactory.getValidator()
                    .validate(new AdminRequests.RoleChange("target-user", "OWNER"));

            assertFalse(violations.isEmpty());
        } finally {
            validatorFactory.close();
        }
    }

    @Test
    void userCannotChangeTheirOwnRole() {
        var firebase = mock(com.itemhub.securityapi.config.FirebaseClientProvider.class);
        var service = new UserManagementService(firebase, mock(AuditService.class), permissions);
        var actor = new FirebasePrincipal("same-user", "user@example.test", "Test User",
                AppRole.SUPER_ADMIN, "APPROVED", true);
        var request = new AdminRequests.RoleChange("same-user", "VIEWER");

        assertThrows(ApiException.class, () -> service.changeRole(
                actor, request, mock(jakarta.servlet.http.HttpServletRequest.class)));
        verifyNoInteractions(firebase);
    }

    private UsernamePasswordAuthenticationToken authentication(AppRole role) {
        FirebasePrincipal principal = new FirebasePrincipal(
                "uid-1", "user@example.test", "Test User", role, "APPROVED", true);
        return new UsernamePasswordAuthenticationToken(
                principal, null, java.util.List.of(new SimpleGrantedAuthority("ROLE_" + role.name())));
    }
}
