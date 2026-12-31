package com.transportation.simulator.common.error;

import java.util.Map;
import org.springframework.http.HttpStatusCode;

/**
 * A business error with a stable, application-defined code, e.g.
 * {@code new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email is already registered.")}.
 * The detail is shown to the client, so it must not contain internal information.
 */
public class ApiException extends RuntimeException {

    private final HttpStatusCode status;
    private final String code;
    private final transient Map<String, Object> properties;

    public ApiException(HttpStatusCode status, String code, String detail) {
        this(status, code, detail, Map.of());
    }

    /** {@code properties} become extra fields of the Problem Details body, e.g. the seats that were taken. */
    public ApiException(HttpStatusCode status, String code, String detail, Map<String, Object> properties) {
        super(detail);
        this.status = status;
        this.code = code;
        this.properties = Map.copyOf(properties);
    }

    public HttpStatusCode status() {
        return status;
    }

    public String code() {
        return code;
    }

    public Map<String, Object> properties() {
        return properties;
    }
}
