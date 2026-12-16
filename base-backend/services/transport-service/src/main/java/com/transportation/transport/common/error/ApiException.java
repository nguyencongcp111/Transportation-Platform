package com.transportation.transport.common.error;

import org.springframework.http.HttpStatusCode;

/**
 * A business error with a stable, application-defined code, e.g.
 * {@code new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email is already registered.")}.
 * The detail is shown to the client, so it must not contain internal information.
 */
public class ApiException extends RuntimeException {

    private final HttpStatusCode status;
    private final String code;

    public ApiException(HttpStatusCode status, String code, String detail) {
        super(detail);
        this.status = status;
        this.code = code;
    }

    public HttpStatusCode status() {
        return status;
    }

    public String code() {
        return code;
    }
}
