package com.transportation.transport.common.error;

/** One entry of the {@code errors} array of a validation Problem Details response. */
public record ValidationError(String field, String message) {
}
