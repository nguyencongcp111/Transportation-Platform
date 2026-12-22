package com.transportation.transport.trip.management.api;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.transportation.transport.trip.domain.TripStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record ManagedTripResponse(UUID tripId, UUID scheduleId, TripStatus status, boolean editable,
        boolean openingPending, UUID routeId, String routeName, UUID vehicleId, String plate, LocalDate departureDate,
        @JsonFormat(pattern = "HH:mm") LocalTime departureTime, Instant departureAt, Instant arrivalAt,
        List<Fare> fares) {

    public record Fare(UUID seatClassId, String seatClassName, long price) {
    }

    public static ManagedTripResponse of(ManagedTripSummary t, List<Fare> fares) {
        return new ManagedTripResponse(t.tripId(), t.scheduleId(), t.status(), t.editable(), t.openingPending(),
                t.routeId(), t.routeName(), t.vehicleId(), t.plate(), t.departureDate(), t.departureTime(),
                t.departureAt(), t.arrivalAt(), fares);
    }
}
