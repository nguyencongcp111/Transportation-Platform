package com.transportation.ride.driver.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** A driver's profile and vehicle (plan R4). */
public record SubmitDriverProfileRequest(
        @NotBlank @Size(max = 100) String fullName,
        @NotBlank @Pattern(regexp = "^0\\d{9,10}$") String phone,
        @NotBlank @Size(max = 20) String licenseNumber,
        @NotNull @Valid VehicleRequest vehicle) {
}
