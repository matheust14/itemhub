package com.itemhub.securityapi.exception;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import com.itemhub.securityapi.audit.AuditService;
import com.itemhub.securityapi.security.FirebasePrincipal;
import java.util.List;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private final AuditService audit;

    public GlobalExceptionHandler(AuditService audit) {
        this.audit = audit;
    }
    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiErrorResponse> handleApiException(ApiException exception) {
        HttpHeaders headers = new HttpHeaders();
        if (exception.retryAfterSeconds() > 0) {
            headers.set(HttpHeaders.RETRY_AFTER, Long.toString(exception.retryAfterSeconds()));
        }
        return ResponseEntity.status(exception.status())
                .headers(headers)
                .body(error(exception.code(), exception.getMessage()));
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, ConstraintViolationException.class,
            HttpMessageNotReadableException.class})
    ResponseEntity<ApiErrorResponse> handleInvalidInput(Exception exception) {
        return ResponseEntity.badRequest().body(error("invalid_request",
                "Revise os dados enviados e tente novamente."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ApiErrorResponse> handleUploadTooLarge() {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(error("payload_too_large", "O arquivo excede o limite permitido."));
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiErrorResponse> handleAccessDenied(
            Authentication authentication, HttpServletRequest request) {
        if (authentication != null && authentication.getPrincipal() instanceof FirebasePrincipal principal) {
            try {
                audit.append(audit.event(principal, "AUTHORIZATION_DENIED", "API", request.getRequestURI(),
                        "A ação solicitada não é permitida.", List.of(), request));
            } catch (Exception exception) {
                org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class)
                        .error("Não foi possível registrar uma falha de autorização. correlationId={} exceptionType={}",
                                correlationId(), exception.getClass().getSimpleName());
            }
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(error("forbidden", "Você não tem permissão para realizar esta operação."));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiErrorResponse> handleUnexpected(Exception exception, HttpServletRequest request) {
        org.slf4j.LoggerFactory.getLogger(GlobalExceptionHandler.class)
                .error("Falha não tratada na API. correlationId={} path={} exceptionType={}",
                        correlationId(), request.getRequestURI(), exception.getClass().getSimpleName());
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(error("internal_error", "Não foi possível concluir a operação. Tente novamente."));
    }

    private ApiErrorResponse error(String code, String message) {
        return new ApiErrorResponse(code, message, correlationId());
    }

    private String correlationId() {
        return MDC.get("correlationId");
    }
}
