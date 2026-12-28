package com.transportation.booking.hold.api;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record HoldRequest(@NotNull UUID tripId, @NotEmpty List<@NotNull UUID> tripSeatIds) {
}
