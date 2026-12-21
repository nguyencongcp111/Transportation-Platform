package com.transportation.booking.inventory.api;

import java.util.List;
import java.util.UUID;

/** inventoryStatus: OPEN, SALE_CLOSED, CANCELLED or NOT_INITIALIZED. */
public record AvailabilityBatchResponse(List<Item> items) {

    public record Item(UUID tripId, String inventoryStatus, int availableSeats) {
    }
}
