package com.transportation.simulator.payment;

import com.transportation.simulator.common.error.ApiException;
import com.transportation.simulator.payment.SimulatedPayment.Status;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * The provider's side of a payment, kept in memory: a restart forgets everything, like a provider outage. Each
 * payment gets exactly one result, chosen on the bank page or EXPIRED once its deadline passes.
 */
@Service
class SimulatedPayments {

    record Created(SimulatedPayment payment, boolean isNew) {
    }

    private final Map<UUID, SimulatedPayment> byPaymentId = new ConcurrentHashMap<>();
    private final Map<String, UUID> paymentIdByRef = new ConcurrentHashMap<>();
    private final SimulatorProperties properties;
    private final CallbackSender callbacks;
    private final Clock clock;

    SimulatedPayments(SimulatorProperties properties, CallbackSender callbacks, Clock clock) {
        this.properties = properties;
        this.callbacks = callbacks;
        this.clock = clock;
    }

    /** The same paymentId always gets the same transaction. */
    Created create(UUID paymentId, long amount, String description, Instant deadline, String callbackUrl) {
        if (!callbackUrl.startsWith(properties.allowedCallbackPrefix())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "CALLBACK_URL_NOT_ALLOWED",
                    "Callbacks may only go to the configured address.");
        }
        SimulatedPayment known = byPaymentId.get(paymentId);
        if (known != null) {
            return new Created(known, false);
        }
        SimulatedPayment fresh = new SimulatedPayment(paymentId, "SIM" + UUID.randomUUID().toString().replace("-", ""),
                amount, description, deadline, callbackUrl, Status.PENDING);
        if (!fresh.isOpen(clock.instant())) {
            throw deadlinePassed();
        }
        paymentIdByRef.put(fresh.ref(), paymentId);
        SimulatedPayment winner = byPaymentId.computeIfAbsent(paymentId, id -> fresh);
        if (winner != fresh) {
            paymentIdByRef.remove(fresh.ref()); // the same request arrived twice at once
        }
        return new Created(winner, winner == fresh);
    }

    SimulatedPayment find(String ref) {
        UUID paymentId = paymentIdByRef.get(ref);
        SimulatedPayment payment = paymentId == null ? null : byPaymentId.get(paymentId);
        if (payment == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PAYMENT_NOT_FOUND", "Payment not found.");
        }
        return payment;
    }

    /** Sets the result now and reports it after the delay, once plus the asked duplicates. */
    void decide(String ref, Status result, Duration delay, int duplicates) {
        UUID paymentId = find(ref).paymentId();
        Instant now = clock.instant();
        SimulatedPayment decided = byPaymentId.computeIfPresent(paymentId, (id, payment) -> {
            if (payment.status() != Status.PENDING) {
                throw new ApiException(HttpStatus.CONFLICT, "PAYMENT_ALREADY_DECIDED",
                        "The payment already has a result.");
            }
            if (!payment.isOpen(now)) {
                throw deadlinePassed();
            }
            return payment.with(result);
        });
        callbacks.send(decided, now, delay, 1 + duplicates);
    }

    /** Reports payments nobody answered before their deadline. */
    @Scheduled(fixedDelayString = "${simulator.expiry-interval}", initialDelayString = "${simulator.expiry-interval}")
    void expireDue() {
        Instant now = clock.instant();
        for (UUID paymentId : byPaymentId.keySet()) {
            boolean[] expired = {false};
            SimulatedPayment payment = byPaymentId.computeIfPresent(paymentId, (id, current) -> {
                expired[0] = current.status() == Status.PENDING && !current.isOpen(now);
                return expired[0] ? current.with(Status.EXPIRED) : current;
            });
            if (expired[0]) {
                callbacks.send(payment, now, Duration.ZERO, 1);
            }
        }
    }

    private static ApiException deadlinePassed() {
        return new ApiException(HttpStatus.CONFLICT, "PAYMENT_DEADLINE_PASSED", "The payment deadline has passed.");
    }
}
