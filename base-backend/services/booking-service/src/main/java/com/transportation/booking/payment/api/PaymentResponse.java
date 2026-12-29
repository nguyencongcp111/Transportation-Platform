package com.transportation.booking.payment.api;

import java.util.UUID;

/** One attempt to pay. The QR content is null until the gateway has accepted it; paySecondsLeft is 0 once it ended. */
public record PaymentResponse(UUID paymentId, String method, long amount, String status, String gatewayTransactionRef,
        String qrPayload, long paySecondsLeft, String failureReason) {
}
