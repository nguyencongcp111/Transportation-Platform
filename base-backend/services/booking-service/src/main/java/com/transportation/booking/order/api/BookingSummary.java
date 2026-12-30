package com.transportation.booking.order.api;

import com.transportation.booking.order.api.BookingResponse.Refund;
import com.transportation.booking.order.api.BookingResponse.Stop;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** One line in a customer's list of bookings; fields as in {@link BookingResponse}, seats in layout order. */
public record BookingSummary(UUID bookingId, String bookingCode, String status, Stop pickup, Stop dropoff,
        List<String> seatCodes, long totalAmount, Instant createdAt, Refund refund) {
}
