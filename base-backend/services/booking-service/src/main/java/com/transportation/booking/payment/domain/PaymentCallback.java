package com.transportation.booking.payment.domain;

import java.time.Instant;
import java.util.UUID;

/** What the payment gateway reports. A repeated report carries the same eventId. */
public record PaymentCallback(String eventId, UUID paymentId, String gatewayTransactionRef, Result result,
        Long amount, Instant occurredAt) {

    public enum Result { SUCCEEDED, FAILED, EXPIRED }

    public boolean isComplete() {
        return eventId != null && !eventId.isBlank() && paymentId != null && gatewayTransactionRef != null
                && result != null && amount != null && occurredAt != null;
    }
}
