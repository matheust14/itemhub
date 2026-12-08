package com.itemhub.securityapi.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AdminMfaPolicyTests {
    @Test
    void onlyEnforcedAdministratorsRequireTotp() {
        assertFalse(AdminMfaPolicy.rejects(AppRole.ADMIN, false, false));
        assertFalse(AdminMfaPolicy.rejects(AppRole.USER, true, false));
        assertFalse(AdminMfaPolicy.rejects(AppRole.ADMIN, true, true));
        assertTrue(AdminMfaPolicy.rejects(AppRole.ADMIN, true, false));
        assertTrue(AdminMfaPolicy.rejects(AppRole.SUPER_ADMIN, true, false));
    }
}
