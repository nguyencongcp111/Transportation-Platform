package com.transportation.transport.inventory.infra;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Body of booking-service PUT /internal/trips/{tripId}/inventory (transport's own copy of the contract). */
public record InitInventoryPayload(UUID providerId, Instant departureTime, List<Seat> seats,
        List<RouteStop> routeStops, List<RefundRule> cancellationPolicy) {

    public record Seat(UUID seatId, String seatCode, int deck, int rowNo, int colNo, UUID seatClassId,
            String seatClassName, long price) {
    }

    public record RouteStop(UUID stopId, String name, int stopSeq, int offsetMin, boolean isPickup,
            boolean isDropoff) {
    }

    public record RefundRule(int hoursBeforeDeparture, int refundPercent) {
    }
}
