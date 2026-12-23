package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatCodes;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** A one-deck layout drawn by the provider. 16 x 6 stays below the 100 seats booking-service accepts per trip. */
public record CreateCustomSeatLayoutRequest(@NotBlank @Size(max = 100) String name, @Min(1) @Max(16) int rows,
        @Min(1) @Max(6) int cols, @Min(1) int seatCount, @NotNull UUID defaultSeatClassId,
        @NotEmpty List<@NotNull @Valid SeatPosition> seats) {

    /** {@code row} and {@code col} count from 1. */
    public record SeatPosition(@NotNull @Pattern(regexp = SeatCodes.PATTERN) String seatCode, int row, int col) {

        public SeatPosition {
            seatCode = SeatCodes.clean(seatCode);
        }
    }
}
