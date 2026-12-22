package com.transportation.transport.fleet.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record VehicleRequest(@NotBlank @Size(max = 20) String plate, @NotNull UUID vehicleTypeId,
        @NotNull UUID layoutId) {
}
