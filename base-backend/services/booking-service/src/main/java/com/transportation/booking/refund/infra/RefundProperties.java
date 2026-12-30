package com.transportation.booking.refund.infra;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * {@code lease} is how long one worker keeps a refund to itself; {@code backoff} holds the waits between attempts,
 * so there is one attempt more than there are waits.
 */
@ConfigurationProperties(prefix = "booking.refund")
public record RefundProperties(Duration lease, List<Duration> backoff) {
}
