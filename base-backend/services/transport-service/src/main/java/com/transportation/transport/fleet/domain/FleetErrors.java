package com.transportation.transport.fleet.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ValidationError;
import java.util.List;
import org.springframework.http.HttpStatus;

/** Errors shared by the fleet services: 404 for a path id, 422 with a field for a body id (plan C2). */
public final class FleetErrors {

    private FleetErrors() {
    }

    public static ApiException notFound(String code, String detail) {
        return new ApiException(HttpStatus.NOT_FOUND, code, detail);
    }

    public static ApiException invalidReference(String code, String field, String detail) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, code, detail)
                .withProperty("errors", List.of(new ValidationError(field, detail)));
    }

    public static ApiException conflict(String code, String detail) {
        return new ApiException(HttpStatus.CONFLICT, code, detail);
    }
}
