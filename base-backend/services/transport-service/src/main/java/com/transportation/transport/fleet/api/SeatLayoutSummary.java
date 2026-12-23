package com.transportation.transport.fleet.api;

import java.util.List;
import java.util.UUID;

/** {@code rows} and {@code cols} are the size of the largest deck. */
public record SeatLayoutSummary(UUID layoutId, String name, int seatCount, int decks, int rows, int cols,
        List<String> seatClassNames) {
}
