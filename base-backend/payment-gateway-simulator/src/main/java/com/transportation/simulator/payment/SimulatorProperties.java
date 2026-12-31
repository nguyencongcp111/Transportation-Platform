package com.transportation.simulator.payment;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "simulator")
public record SimulatorProperties(String secret, String bankPageUrl, String allowedCallbackPrefix,
        Callback callback) {

    /** Waits before the second, third, … attempt; after the last one the callback is given up. */
    public record Callback(List<Duration> retryDelays) {
    }

    public SimulatorProperties {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("PAYMENT_SIMULATOR_SECRET must be set to sign payment callbacks");
        }
    }
}
