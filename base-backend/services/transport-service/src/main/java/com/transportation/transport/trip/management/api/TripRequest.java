package com.transportation.transport.trip.management.api;

import com.transportation.transport.common.validation.SupportedDate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/** Date and time are local to transport.search.zone (plan T2). */
public record TripRequest(@NotNull UUID routeId, @NotNull UUID vehicleId,
        @NotNull @SupportedDate LocalDate departureDate, @NotNull LocalTime departureTime,
        @NotEmpty List<@NotNull @Valid FareRequest> fares) {
}
