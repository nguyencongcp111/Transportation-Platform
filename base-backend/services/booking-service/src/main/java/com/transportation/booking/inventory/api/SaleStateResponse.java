package com.transportation.booking.inventory.api;

import java.util.UUID;

public record SaleStateResponse(UUID tripId, String status) {
}
