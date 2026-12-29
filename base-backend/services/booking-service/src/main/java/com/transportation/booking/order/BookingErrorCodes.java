package com.transportation.booking.order;

public final class BookingErrorCodes {

    public static final String BOOKING_NOT_FOUND = "BOOKING_NOT_FOUND";

    /** The seats already belong to a booking that waits for payment; the body carries its bookingId. */
    public static final String BOOKING_PENDING = "BOOKING_PENDING";

    private BookingErrorCodes() {
    }
}
