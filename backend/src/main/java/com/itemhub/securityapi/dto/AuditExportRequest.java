package com.itemhub.securityapi.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record AuditExportRequest(@Min(0) @Max(1_000_000) int count) {
}
