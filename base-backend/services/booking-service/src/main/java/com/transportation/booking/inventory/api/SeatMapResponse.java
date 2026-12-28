package com.transportation.booking.inventory.api;

import java.util.List;
import java.util.UUID;

/**
 * The seat map of one trip for customers (design §8.3). onSale is false when seats cannot be held right
 * now (sale closed, cancelled, or inside the sale cutoff); the map is still shown. Seat status is AVAILABLE,
 * HELD or SOLD; who holds a seat is never shown.
 */
public record SeatMapResponse(UUID tripId, String inventoryStatus, boolean onSale, int maxSeatsPerBooking,
        List<Seat> seats) {

    public record Seat(UUID tripSeatId, String seatCode, int deck, int rowNo, int colNo, UUID seatClassId,
            String seatClassName, long price, String status) {
    }
}
