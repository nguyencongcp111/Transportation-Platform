package com.transportation.ride.driver.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VehicleRequest(
        @NotBlank @Size(max = 20) @ValidPlateNumber String plateNumber,
        @NotBlank @Size(max = 100) String makeModel,
        @NotBlank @Size(max = 30) String color,
        @NotBlank String vehicleTypeCode) {
}
