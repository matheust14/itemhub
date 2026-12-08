package com.itemhub.securityapi.exception;

public record ApiErrorResponse(String code, String message, String correlationId) {
}
