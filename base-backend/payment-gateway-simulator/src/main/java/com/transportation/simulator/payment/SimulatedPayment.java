package com.transportation.simulator.payment;

import java.time.Instant;
import java.util.UUID;

/** One payment request of a merchant, as the simulated provider knows it. */
record SimulatedPayment(UUID paymentId, String ref, long amount, String description, Instant deadline,
        String callbackUrl, Status status) {

    enum Status { PENDING, SUCCEEDED, FAILED, EXPIRED }

    SimulatedPayment with(Status result) {
        return new SimulatedPayment(paymentId, ref, amount, description, deadline, callbackUrl, result);
    }

    boolean isOpen(Instant now) {
        return now.isBefore(deadline);
    }
}
