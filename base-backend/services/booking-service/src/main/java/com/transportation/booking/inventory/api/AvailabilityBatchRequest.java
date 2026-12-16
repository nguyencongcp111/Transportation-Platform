package com.transportation.booking.inventory.api;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;
import java.util.UUID;

public record AvailabilityBatchRequest(@NotEmpty @Size(max = 200) Set<@NotNull UUID> tripIds) {
}
