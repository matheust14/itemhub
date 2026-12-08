package com.itemhub.securityapi.security;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

@Component("permissionService")
public class PermissionService {
    private static final Map<AppRole, Set<Permission>> PERMISSIONS = Map.of(
            AppRole.VIEWER, EnumSet.of(Permission.VIEW),
            AppRole.USER, EnumSet.of(Permission.VIEW, Permission.CREATE, Permission.EDIT),
            AppRole.MODERATOR, EnumSet.of(Permission.VIEW, Permission.CREATE, Permission.EDIT,
                    Permission.DELETE, Permission.MANAGE_TAXONOMY, Permission.RESTORE_BACKUP),
            AppRole.ADMIN, EnumSet.of(Permission.VIEW, Permission.CREATE, Permission.EDIT,
                    Permission.DELETE, Permission.MANAGE_TAXONOMY, Permission.RESTORE_BACKUP,
                    Permission.APPROVE_USERS, Permission.VIEW_AUDIT, Permission.MANAGE_PERMISSIONS,
                    Permission.DELETE_MOVEMENTS),
            AppRole.SUPER_ADMIN, EnumSet.allOf(Permission.class));

    public boolean has(Authentication authentication, String action) {
        if (authentication == null || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof FirebasePrincipal principal)) {
            return false;
        }
        try {
            return PERMISSIONS.get(principal.role()).contains(Permission.valueOf(action));
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    public boolean can(AppRole role, Permission permission) {
        return PERMISSIONS.get(role).contains(permission);
    }
}
