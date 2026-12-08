package com.itemhub.securityapi.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record StockMovementRequest(
        @NotNull MovementType type,
        @NotNull @PositiveOrZero Long quantity,
        @NotBlank @Size(max = 500) String reason) {
    public enum MovementType {
        ENTRADA,
        SAIDA,
        AJUSTE
    }
}
