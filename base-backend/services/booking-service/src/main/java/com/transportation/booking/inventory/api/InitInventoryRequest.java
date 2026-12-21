package com.transportation.booking.inventory.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Complete sale configuration of a trip, sent once when the provider opens it for sale. */
public record InitInventoryRequest(
        @NotNull UUID providerId,
        @NotNull Instant departureTime,
        @NotEmpty @Size(max = 100) List<@Valid @NotNull SeatDto> seats,
        @NotNull @Size(min = 2) List<@Valid @NotNull RouteStopDto> routeStops,
        @NotEmpty List<@Valid @NotNull RefundRuleDto> cancellationPolicy) {

    public record SeatDto(@NotNull UUID seatId, @NotBlank @Size(max = 10) String seatCode, @Min(1) int deck,
            @Min(1) int rowNo, @Min(1) int colNo, @NotNull UUID seatClassId,
            @NotBlank @Size(max = 50) String seatClassName, @Positive long price) {
    }

    public record RouteStopDto(@NotNull UUID stopId, @NotBlank String name, @Min(1) int stopSeq,
            @Min(0) int offsetMin, boolean isPickup, boolean isDropoff) {
    }

    public record RefundRuleDto(@Min(0) int hoursBeforeDeparture, @Min(0) @Max(100) int refundPercent) {
    }

    @AssertTrue(message = "seatId must be unique")
    public boolean isSeatIdsUnique() {
        return seats == null || seats.stream().map(s -> s == null ? null : s.seatId()).distinct().count() == seats.size();
    }

    @AssertTrue(message = "at least one pickup and one drop-off stop are required")
    public boolean isPickupAndDropoffPresent() {
        return routeStops == null || (routeStops.stream().anyMatch(s -> s != null && s.isPickup())
                && routeStops.stream().anyMatch(s -> s != null && s.isDropoff()));
    }
}
