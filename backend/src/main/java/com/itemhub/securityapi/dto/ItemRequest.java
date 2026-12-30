package com.itemhub.securityapi.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

@JsonIgnoreProperties(value = {"price", "imageUrl", "preco", "imagemUrl"})
public record ItemRequest(
        @Size(max = 128) String id,
        @NotBlank @Size(max = 160) String name,
        @NotBlank @Size(max = 80) String code,
        @Size(max = 4000) String description,
        @NotBlank @Size(max = 128) String categoryId,
        @Size(max = 100) String categoryName,
        @NotBlank @Size(max = 128) String locationId,
        @Size(max = 100) String locationName,
        @NotNull @PositiveOrZero @Max(1_000_000_000) Long quantity,
        @NotNull @PositiveOrZero @Max(1_000_000_000) Long minQuantity,
        @NotBlank @Size(max = 40) String unit,
        @Size(max = 160) String supplier,
        @Size(max = 80) String expectedRevision) {
}
