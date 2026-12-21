package com.transportation.booking.inventory.api;

import java.util.UUID;

public record InitInventoryResponse(UUID tripId, String status, long seatCount, boolean created) {
}
