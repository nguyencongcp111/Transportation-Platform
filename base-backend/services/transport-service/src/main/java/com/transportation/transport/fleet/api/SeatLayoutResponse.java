package com.transportation.transport.fleet.api;

import java.util.List;
import java.util.UUID;

/** {@code inUse}: a trip using this layout is on sale, so seat classes are locked (plan C5). */
public record SeatLayoutResponse(UUID layoutId, String name, int seatCount, boolean inUse, List<Seat> seats) {

    public record Seat(String seatCode, int deck, int rowNo, int colNo, UUID seatClassId, String seatClassName) {
    }
}
