package com.transportation.transport.trip.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.transportation.transport.trip.api.TripSearchItem.StopRef;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record TripDetailResponse(UUID tripId, String providerName, String vehicleTypeName, String routeName,
        StopRef origin, StopRef destination, Instant departureTime, Instant arrivalTime, int durationMinutes,
        List<SeatClassFare> seatClasses, List<StopPoint> pickupPoints, List<StopPoint> dropoffPoints,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer availableSeats, boolean availabilityKnown) {

    public record SeatClassFare(UUID seatClassId, String name, String amenities, long price) {
    }

    public record StopPoint(UUID stopId, String name, Instant time) {
    }
}
