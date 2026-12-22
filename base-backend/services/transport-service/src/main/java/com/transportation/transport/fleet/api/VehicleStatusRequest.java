package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleStatus;
import jakarta.validation.constraints.NotNull;

public record VehicleStatusRequest(@NotNull VehicleStatus status) {
}
