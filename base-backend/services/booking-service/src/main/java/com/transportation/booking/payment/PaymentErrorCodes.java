package com.transportation.booking.payment;

public final class PaymentErrorCodes {

    /** Too late to pay: the booking ended, or ends too soon for a payment to arrive in time. */
    public static final String BOOKING_EXPIRED = "BOOKING_EXPIRED";

    /** The booking does not wait for payment: already paid, or cancelled. */
    public static final String BOOKING_NOT_PAYABLE = "BOOKING_NOT_PAYABLE";
    public static final String PAYMENT_GATEWAY_UNAVAILABLE = "PAYMENT_GATEWAY_UNAVAILABLE";

    public static final String INVALID_CALLBACK_SIGNATURE = "INVALID_CALLBACK_SIGNATURE";

    /** A signed callback about a payment we do not know, or with another amount or reference. */
    public static final String CALLBACK_MISMATCH = "CALLBACK_MISMATCH";

    private PaymentErrorCodes() {
    }
}
