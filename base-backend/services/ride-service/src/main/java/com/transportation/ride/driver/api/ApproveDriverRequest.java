package com.transportation.ride.driver.api;

import jakarta.validation.constraints.NotNull;

/** {@code expectedVersion} is the profile version the administrator reviewed. */
public record ApproveDriverRequest(@NotNull Long expectedVersion) {
}
