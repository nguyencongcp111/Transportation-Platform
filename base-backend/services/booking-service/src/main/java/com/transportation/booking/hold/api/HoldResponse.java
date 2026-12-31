package com.transportation.booking.hold.api;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A customer's live hold. remainingSeconds is measured on the server when it answers, so the countdown does
 * not depend on the customer's clock; paying closes earlier, after paySecondsLeft. Seats come in layout order.
 * bookingId names the booking these seats wait in for payment, null before there is one.
 */
public record HoldResponse(UUID holdId, UUID tripId, Instant expiresAt, long remainingSeconds, List<Seat> seats,
        long subtotal, long paySecondsLeft, UUID bookingId) {

    public record Seat(UUID tripSeatId, String seatCode, String seatClassName, long price) {
    }

    public static HoldResponse of(UUID holdId, UUID tripId, Instant expiresAt, Instant now, List<Seat> seats,
            long paySecondsLeft, UUID bookingId) {
        return new HoldResponse(holdId, tripId, expiresAt, Math.max(0, Duration.between(now, expiresAt).toSeconds()),
                seats, seats.stream().mapToLong(Seat::price).sum(), paySecondsLeft, bookingId);
    }
}
