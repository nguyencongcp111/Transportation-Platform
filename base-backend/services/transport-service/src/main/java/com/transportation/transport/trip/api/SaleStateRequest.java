package com.transportation.transport.trip.api;

import com.transportation.transport.trip.domain.SaleState;
import jakarta.validation.constraints.NotNull;

public record SaleStateRequest(@NotNull SaleState status) {
}
