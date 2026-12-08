package com.itemhub.securityapi.security;

public record FirebasePrincipal(
        String uid,
        String email,
        String displayName,
        AppRole role,
        String status,
        boolean approved,
        long authTime,
        boolean totpAuthenticated) {
    public FirebasePrincipal(
            String uid, String email, String displayName, AppRole role, String status, boolean approved) {
        this(uid, email, displayName, role, status, approved, 0L, false);
    }
}
