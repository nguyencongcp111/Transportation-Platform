package com.transportation.booking.order.domain;

import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * How long a customer may still pay: until a margin before the hold ends, so that a payment made at the last
 * moment reaches us while the seats are still theirs (design §7.4).
 */
@Component
public class PaymentWindow {

    private final Duration margin;

    public PaymentWindow(@Value("${booking.hold-duration}") Duration holdDuration,
            @Value("${booking.payment-deadline-margin}") Duration margin) {
        if (margin.isNegative() || margin.compareTo(holdDuration) >= 0) {
            throw new IllegalStateException("booking.payment-deadline-margin (" + margin + ") must be shorter than"
                    + " booking.hold-duration (" + holdDuration + "), or no booking could ever be paid");
        }
        this.margin = margin;
    }

    /** From this moment on no payment is accepted for seats held until {@code expiresAt}. */
    public Instant deadline(Instant expiresAt) {
        return expiresAt.minus(margin);
    }

    public boolean isOpen(Instant expiresAt, Instant now) {
        return now.isBefore(deadline(expiresAt));
    }

    /** Whole seconds left to pay, never negative. */
    public long secondsLeft(Instant expiresAt, Instant now) {
        return Math.max(0, Duration.between(now, deadline(expiresAt)).toSeconds());
    }
}
