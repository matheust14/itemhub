package com.itemhub.securityapi.security;

import java.util.Locale;

public enum AppRole {
    VIEWER,
    USER,
    MODERATOR,
    ADMIN,
    SUPER_ADMIN;

    public static AppRole from(Object value) {
        if (value == null) {
            return VIEWER;
        }
        try {
            return valueOf(value.toString().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            return VIEWER;
        }
    }

    public boolean isAdmin() {
        return this == ADMIN || this == SUPER_ADMIN;
    }
}
