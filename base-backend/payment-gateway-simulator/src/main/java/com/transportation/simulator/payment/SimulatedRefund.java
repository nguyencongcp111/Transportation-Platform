package com.transportation.simulator.payment;

import java.time.Instant;
import java.util.UUID;

/** Money given back; {@code key} is the merchant's own id of the refund. */
record SimulatedRefund(UUID key, String ref, long amount, Instant refundedAt) {
}
