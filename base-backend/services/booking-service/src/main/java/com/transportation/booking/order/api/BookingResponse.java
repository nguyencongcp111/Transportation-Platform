package com.transportation.booking.order.api;

import com.transportation.booking.payment.api.PaymentResponse;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A booking as its owner sees it. A booking past its deadline reads EXPIRED even before the expiry job ran.
 * Both second counts are measured on the server when it answers and are 0 once there is nothing to wait for;
 * paying closes earlier than the booking. Items come in layout order. payment is the latest attempt, refund the
 * latest refund; both are null when there is none.
 */
public record BookingResponse(UUID bookingId, String bookingCode, UUID tripId, String status, Instant departureTime,
        Stop pickup, Stop dropoff, List<Item> items, long subtotal, long discountAmount, long totalAmount,
        Instant createdAt, Instant expiresAt, long remainingSeconds, long paySecondsLeft, Instant confirmedAt,
        PaymentResponse payment, Refund refund) {

    public record Stop(UUID stopId, String name, Instant time) {
    }

    public record Item(UUID tripSeatId, String seatCode, String seatClassName, String passengerName,
            String passengerPhone, long price, String ticketCode) {
    }

    public record Refund(String status, String reason, long amount) {
    }
}
