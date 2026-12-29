package com.transportation.booking.payment.infra;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Where the payment gateway is, where it reports results, and the secret that signs those reports. */
@ConfigurationProperties(prefix = "booking.payment")
public record PaymentProperties(String gatewayUrl, String callbackUrl, Duration timeout, String secret) {

    public PaymentProperties {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("PAYMENT_SIMULATOR_SECRET must be set to check payment callbacks");
        }
    }
}
