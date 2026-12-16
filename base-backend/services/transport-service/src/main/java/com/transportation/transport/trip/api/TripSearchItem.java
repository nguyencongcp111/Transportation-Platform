package com.transportation.transport.trip.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.UUID;

/** departureTime is at the origin stop, arrivalTime at the destination stop; availableSeats is null when unknown. */
public record TripSearchItem(UUID tripId, UUID providerId, String providerName, String routeName, StopRef origin,
        StopRef destination, Instant departureTime, Instant arrivalTime, int durationMinutes, long priceFrom,
        @JsonInclude(JsonInclude.Include.NON_NULL) Integer availableSeats, boolean availabilityKnown) {

    public record StopRef(UUID stopId, String name) {
    }

    public TripSearchItem withAvailability(Integer seats, boolean known) {
        return new TripSearchItem(tripId, providerId, providerName, routeName, origin, destination, departureTime,
                arrivalTime, durationMinutes, priceFrom, seats, known);
    }
}
