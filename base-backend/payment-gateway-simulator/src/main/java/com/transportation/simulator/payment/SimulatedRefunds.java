package com.transportation.simulator.payment;

import com.transportation.simulator.common.error.ApiException;
import com.transportation.simulator.payment.SimulatedPayment.Status;
import java.time.Clock;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** Refunds of paid payments, at most one each and kept in memory like the payments. */
@Service
class SimulatedRefunds {

    record Created(SimulatedRefund refund, boolean isNew) {
    }

    private final Map<String, SimulatedRefund> byPaymentRef = new ConcurrentHashMap<>();
    private final SimulatedPayments payments;
    private final Clock clock;

    SimulatedRefunds(SimulatedPayments payments, Clock clock) {
        this.payments = payments;
        this.clock = clock;
    }

    /** The same key always gets the refund it made first. */
    Created refund(UUID key, String gatewayTransactionRef, long amount) {
        SimulatedPayment payment = payments.find(gatewayTransactionRef);
        if (payment.status() != Status.SUCCEEDED) {
            throw new ApiException(HttpStatus.CONFLICT, "PAYMENT_NOT_PAID", "The payment was never paid.");
        }
        if (amount > payment.amount()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "REFUND_TOO_LARGE",
                    "A refund cannot exceed the payment.");
        }
        SimulatedRefund fresh = new SimulatedRefund(key, "RF" + UUID.randomUUID().toString().replace("-", ""),
                amount, clock.instant());
        SimulatedRefund known = byPaymentRef.putIfAbsent(payment.ref(), fresh);
        if (known == null) {
            return new Created(fresh, true);
        }
        if (!known.key().equals(key)) {
            throw new ApiException(HttpStatus.CONFLICT, "PAYMENT_ALREADY_REFUNDED",
                    "The payment was already refunded.");
        }
        return new Created(known, false);
    }
}
