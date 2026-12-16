package com.transportation.transport.inventory.infra;

/** booking-service could not be reached, timed out or failed with 5xx: a temporary condition. */
public class BookingUnavailableException extends RuntimeException {

    public BookingUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
