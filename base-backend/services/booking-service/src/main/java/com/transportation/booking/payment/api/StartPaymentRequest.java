package com.transportation.booking.payment.api;

import jakarta.validation.constraints.NotNull;

public record StartPaymentRequest(@NotNull Method method) {

    public enum Method { QR }
}
