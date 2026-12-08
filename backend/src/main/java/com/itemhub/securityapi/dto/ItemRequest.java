package com.itemhub.securityapi.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record ItemRequest(
        @Size(max = 128) String id,
        @NotBlank @Size(max = 160) String name,
        @NotBlank @Size(max = 80) String code,
        @Size(max = 4000) String description,
        @NotBlank @Size(max = 128) String categoryId,
        @Size(max = 100) String categoryName,
        @NotBlank @Size(max = 128) String locationId,
        @Size(max = 100) String locationName,
        @NotNull @PositiveOrZero Long quantity,
        @NotNull @PositiveOrZero Long minQuantity,
        @NotBlank @Size(max = 40) String unit,
        @Size(max = 160) String supplier,
        @DecimalMin("0.0") BigDecimal price,
        @Size(max = 2048) String imageUrl,
        @Size(max = 80) String expectedRevision) {
}
