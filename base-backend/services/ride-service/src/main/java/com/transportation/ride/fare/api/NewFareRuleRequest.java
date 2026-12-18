package com.transportation.ride.fare.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** A new fare version in VND (plan R6). */
public record NewFareRuleRequest(
        @NotNull @Min(0) @Max(10_000_000) Long baseFare,
        @NotNull @Min(0) @Max(10_000_000) Long pricePerKm,
        @NotNull @Min(0) @Max(10_000_000) Long pricePerMinute,
        @NotNull @Min(1) @Max(10_000_000) Long minimumFare) {
}
