package com.transportation.ride.driver.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code expectedVersion} is the profile version the administrator reviewed. */
public record RejectDriverRequest(@NotBlank @Size(max = 500) String reason, @NotNull Long expectedVersion) {
}
