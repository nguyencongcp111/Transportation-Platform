package com.transportation.transport.trip.management.api;

import com.transportation.transport.common.validation.SupportedDate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** {@code daysOfWeek}: 1 = Monday … 7 = Sunday. Dates and time are local (plan T2, T5). */
public record TripScheduleRequest(@NotNull UUID routeId, @NotNull UUID vehicleId, @NotNull LocalTime departureTime,
        @NotNull @SupportedDate LocalDate startDate, @NotNull @SupportedDate LocalDate endDate,
        @NotEmpty Set<@NotNull @Min(1) @Max(7) Integer> daysOfWeek,
        @NotEmpty List<@NotNull @Valid FareRequest> fares) {
}
