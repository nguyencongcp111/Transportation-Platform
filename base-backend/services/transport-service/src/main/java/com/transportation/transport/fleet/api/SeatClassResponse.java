package com.transportation.transport.fleet.api;

import java.util.List;
import java.util.UUID;

public record SeatClassResponse(UUID seatClassId, String name, List<String> amenities) {
}
