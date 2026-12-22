package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record VehicleTypeRequest(@NotBlank @Size(max = 100) String name, @NotNull VehicleCategory category) {
}
