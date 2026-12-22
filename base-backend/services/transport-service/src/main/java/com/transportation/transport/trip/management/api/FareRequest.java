package com.transportation.transport.trip.management.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/** Price in VND for one seat class (plan T6). */
public record FareRequest(@NotNull UUID seatClassId, @NotNull @Min(1_000) @Max(100_000_000) Long price) {
}
