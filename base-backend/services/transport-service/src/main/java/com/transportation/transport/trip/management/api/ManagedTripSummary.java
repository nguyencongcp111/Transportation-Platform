package com.transportation.transport.trip.management.api;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.transportation.transport.trip.domain.TripStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/** {@code openingPending}: opening started but booking-service has not confirmed it; the trip is frozen (plan T8). */
public record ManagedTripSummary(UUID tripId, UUID scheduleId, TripStatus status, boolean editable,
        boolean openingPending, UUID routeId, String routeName, UUID vehicleId, String plate, LocalDate departureDate,
        @JsonFormat(pattern = "HH:mm") LocalTime departureTime, Instant departureAt, Instant arrivalAt,
        Long priceFrom) {
}
