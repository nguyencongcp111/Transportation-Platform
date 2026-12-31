package com.transportation.simulator.payment;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reports results to the merchant over HTTP, signed (Coach Booking Design §8.7, §12.5). Retries while the
 * merchant is unreachable or answers 5xx; a 4xx is the merchant's final word.
 */
@Component
class CallbackSender {

    private static final Logger log = LoggerFactory.getLogger(CallbackSender.class);

    record CallbackBody(String eventId, UUID paymentId, String gatewayTransactionRef, String result, long amount,
            Instant occurredAt) {
    }

    private final RestClient http;
    private final TaskScheduler scheduler;
    private final SimulatorProperties properties;
    private final JsonMapper json;
    private final Clock clock;

    CallbackSender(TaskScheduler scheduler, SimulatorProperties properties, JsonMapper json, Clock clock) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build());
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.http = RestClient.builder().requestFactory(factory).build();
        this.scheduler = scheduler;
        this.properties = properties;
        this.json = json;
        this.clock = clock;
    }

    /** Sends {@code copies} callbacks about one event: they share the body, and so the eventId. */
    void send(SimulatedPayment payment, Instant occurredAt, Duration delay, int copies) {
        String body = json.writeValueAsString(new CallbackBody(UUID.randomUUID().toString(), payment.paymentId(),
                payment.ref(), payment.status().name(), payment.amount(), occurredAt));
        for (int i = 0; i < copies; i++) {
            later(delay, payment, body, 0);
        }
    }

    /** On the scheduler's own clock: the delay is real time, whatever clock decides about deadlines. */
    private void later(Duration delay, SimulatedPayment payment, String body, int retries) {
        scheduler.schedule(() -> attempt(payment, body, retries), scheduler.getClock().instant().plus(delay));
    }

    private void attempt(SimulatedPayment payment, String body, int retries) {
        String timestamp = String.valueOf(clock.instant().getEpochSecond());
        try {
            http.post().uri(payment.callbackUrl()).contentType(MediaType.APPLICATION_JSON)
                    .header("X-Simulator-Timestamp", timestamp)
                    .header("X-Simulator-Signature", CallbackSignature.sign(properties.secret(), timestamp, body))
                    .body(body).retrieve().toBodilessEntity();
            log.info("Reported payment {} as {}", payment.paymentId(), payment.status());
        } catch (HttpClientErrorException e) {
            log.error("The merchant refused the callback for payment {} with {}", payment.paymentId(),
                    e.getStatusCode());
        } catch (RestClientException e) {
            List<Duration> waits = properties.callback().retryDelays();
            if (retries == waits.size()) {
                log.error("Gave up the callback for payment {} after {} attempts", payment.paymentId(), retries + 1, e);
                return;
            }
            log.warn("Callback for payment {} failed, retrying in {}", payment.paymentId(), waits.get(retries));
            later(waits.get(retries), payment, body, retries + 1);
        }
    }
}
