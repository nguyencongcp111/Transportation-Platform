package com.transportation.transport.common.error;

import com.transportation.transport.common.web.RequestIdFilter;
import com.transportation.transport.inventory.infra.BookingUnavailableException;
import com.transportation.transport.trip.TripErrorCodes;
import java.net.URI;
import java.sql.SQLException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.method.ParameterValidationResult;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Turns every error into RFC 9457 Problem Details with {@code code}, {@code requestId} and
 * {@code instance}; validation errors become 422 with an {@code errors} array.
 * Internal details (stack traces, SQL, exception messages) never reach the client.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Object> handleApiException(ApiException ex, WebRequest request) {
        ProblemDetail problem = problem(ex.status(), ex.getMessage());
        ex.properties().forEach(problem::setProperty);
        return respond(ex, problem, new HttpHeaders(), ex.status(), ex.code(), request);
    }

    /** booking-service is temporarily unreachable: the caller can retry. */
    @ExceptionHandler(BookingUnavailableException.class)
    ResponseEntity<Object> handleBookingUnavailable(BookingUnavailableException ex, WebRequest request) {
        log.warn("booking-service unavailable: {}", ex.getMessage());
        HttpStatus status = HttpStatus.SERVICE_UNAVAILABLE;
        return respond(ex, problem(status, "The booking service is unavailable; try again."), new HttpHeaders(),
                status, TripErrorCodes.BOOKING_UNAVAILABLE, request);
    }

    /** Thrown by method security (@PreAuthorize) inside controllers; never a 500. */
    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<Object> handleAccessDenied(AccessDeniedException ex, WebRequest request) {
        HttpStatus status = HttpStatus.FORBIDDEN;
        return respond(ex, problem(status, "You do not have permission to access this resource."),
                new HttpHeaders(), status, "FORBIDDEN", request);
    }

    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<Object> handleAuthentication(AuthenticationException ex, WebRequest request) {
        HttpStatus status = HttpStatus.UNAUTHORIZED;
        return respond(ex, problem(status, "Authentication is required."), new HttpHeaders(), status,
                "UNAUTHORIZED", request);
    }

    /** SQLSTATE class 22: a value no column can hold, e.g. text with a NUL character. Anything else is a bug here. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Object> handleDataIntegrity(DataIntegrityViolationException ex, WebRequest request) {
        if (NestedExceptionUtils.getMostSpecificCause(ex) instanceof SQLException sql && sql.getSQLState() != null
                && sql.getSQLState().startsWith("22")) {
            return respond(ex, problem(HttpStatus.BAD_REQUEST, "The request contains a value that cannot be stored."),
                    new HttpHeaders(), HttpStatus.BAD_REQUEST, ErrorCodes.MALFORMED_REQUEST, request);
        }
        return handleUnexpected(ex, request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception ex, WebRequest request) {
        log.error("Unhandled exception", ex);
        HttpStatus status = HttpStatus.INTERNAL_SERVER_ERROR;
        return respond(ex, problem(status, "An unexpected error occurred."), new HttpHeaders(),
                status, ErrorCodes.INTERNAL_ERROR, request);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<ValidationError> errors = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> new ValidationError(e.getField(), e.getDefaultMessage()))
                .toList();
        return validationFailed(ex, errors, headers, request);
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status,
            WebRequest request) {
        List<ValidationError> errors = ex.getParameterValidationResults().stream()
                .flatMap(result -> result.getResolvableErrors().stream()
                        .map(e -> new ValidationError(parameterName(result), e.getDefaultMessage())))
                .toList();
        return validationFailed(ex, errors, headers, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(ex, problem(HttpStatus.BAD_REQUEST, "Request body is malformed or unreadable."),
                headers, HttpStatus.BAD_REQUEST, ErrorCodes.MALFORMED_REQUEST, request);
    }

    @Override
    protected ResponseEntity<Object> handleNoResourceFoundException(NoResourceFoundException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(ex, problem(HttpStatus.NOT_FOUND, "Resource not found."),
                headers, HttpStatus.NOT_FOUND, ErrorCodes.NOT_FOUND, request);
    }

    @Override
    protected ResponseEntity<Object> handleHttpRequestMethodNotSupported(
            HttpRequestMethodNotSupportedException ex, HttpHeaders headers, HttpStatusCode status,
            WebRequest request) {
        return respond(ex, problem(HttpStatus.METHOD_NOT_ALLOWED,
                        "HTTP method is not supported for this resource."),
                headers, HttpStatus.METHOD_NOT_ALLOWED, ErrorCodes.METHOD_NOT_ALLOWED, request);
    }

    /** Every other framework exception keeps Spring's status/detail and gets a code derived from the status. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = body instanceof ProblemDetail pd ? pd : ProblemDetail.forStatus(status);
        if (problem.getProperties() == null || !problem.getProperties().containsKey("code")) {
            enrich(problem, codeFor(status), request);
        }
        return super.handleExceptionInternal(ex, problem, headers, status, request);
    }

    private ResponseEntity<Object> validationFailed(Exception ex, List<ValidationError> errors,
            HttpHeaders headers, WebRequest request) {
        HttpStatus status = HttpStatus.UNPROCESSABLE_CONTENT;
        ProblemDetail problem = problem(status, "One or more fields are invalid.");
        problem.setTitle("Validation Failed");
        problem.setProperty("errors", errors);
        return respond(ex, problem, headers, status, ErrorCodes.VALIDATION_ERROR, request);
    }

    private ResponseEntity<Object> respond(Exception ex, ProblemDetail problem, HttpHeaders headers,
            HttpStatusCode status, String code, WebRequest request) {
        enrich(problem, code, request);
        return super.handleExceptionInternal(ex, problem, headers, status, request);
    }

    private static ProblemDetail problem(HttpStatusCode status, String detail) {
        return ProblemDetail.forStatusAndDetail(status, detail);
    }

    private static void enrich(ProblemDetail problem, String code, WebRequest request) {
        problem.setProperty("code", code);
        problem.setProperty("requestId", MDC.get(RequestIdFilter.MDC_KEY));
        if (request instanceof ServletWebRequest servlet) {
            problem.setInstance(URI.create(servlet.getRequest().getRequestURI()));
        }
    }

    private static String codeFor(HttpStatusCode status) {
        HttpStatus resolved = HttpStatus.resolve(status.value());
        return resolved != null ? resolved.name() : ErrorCodes.INTERNAL_ERROR;
    }

    private static String parameterName(ParameterValidationResult result) {
        String name = result.getMethodParameter().getParameterName();
        return name != null ? name : "parameter";
    }
}
