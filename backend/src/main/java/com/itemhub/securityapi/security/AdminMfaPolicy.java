package com.itemhub.securityapi.security;

public final class AdminMfaPolicy {
    private AdminMfaPolicy() {
    }

    public static boolean rejects(AppRole role, boolean enforcementEnabled, boolean authenticatedWithTotp) {
        return enforcementEnabled && role.isAdmin() && !authenticatedWithTotp;
    }
}
