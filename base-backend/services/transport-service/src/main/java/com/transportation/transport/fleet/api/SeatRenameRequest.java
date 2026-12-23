package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatCodes;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record SeatRenameRequest(@NotBlank String seatCode,
        @NotNull @Pattern(regexp = SeatCodes.PATTERN) String newSeatCode) {

    public SeatRenameRequest {
        newSeatCode = SeatCodes.clean(newSeatCode);
    }
}
