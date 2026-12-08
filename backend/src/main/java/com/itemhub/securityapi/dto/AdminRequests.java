package com.itemhub.securityapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AdminRequests {
    private AdminRequests() {
    }

    public record RoleChange(
            @NotBlank @Size(max = 128) String targetUid,
            @NotBlank @Pattern(regexp = "VIEWER|USER|MODERATOR|ADMIN|SUPER_ADMIN") String role) {
    }

    public record BlockChange(
            @NotBlank @Size(max = 128) String targetUid,
            boolean blocked) {
    }

    public record UserRemoval(@NotBlank @Size(max = 128) String targetUid) {
    }

    public record AccessDecision(
            @NotBlank @Size(max = 128) String userId,
            @Pattern(regexp = "VIEWER|USER|MODERATOR|ADMIN|SUPER_ADMIN") String role,
            @Size(max = 500) String note) {
    }
}
