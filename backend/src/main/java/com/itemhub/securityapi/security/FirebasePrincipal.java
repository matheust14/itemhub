package com.itemhub.securityapi.security;

public record FirebasePrincipal(
        String uid,
        String email,
        String displayName,
        AppRole role,
        String status,
        boolean approved) {
}
