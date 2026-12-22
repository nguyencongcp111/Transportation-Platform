package com.transportation.transport.fleet.api;

import java.util.List;
import java.util.UUID;

public record SeatLayoutSummary(UUID layoutId, String name, int seatCount, List<String> seatClassNames) {
}
