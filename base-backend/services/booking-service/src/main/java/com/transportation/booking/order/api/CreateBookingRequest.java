package com.transportation.booking.order.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Prices are not accepted: they come from the held seats. */
public record CreateBookingRequest(@NotNull UUID holdId, @NotNull UUID pickupStopId, @NotNull UUID dropoffStopId,
        @NotEmpty List<@Valid @NotNull Passenger> passengers) {

    /** Surrounding spaces are dropped, and an empty phone counts as none. */
    public record Passenger(@NotNull UUID tripSeatId, @NotBlank @Size(max = 100) String fullName,
            @Pattern(regexp = "^0\\d{9,10}$", message = "must be a phone number of 10 or 11 digits") String phone) {

        public Passenger {
            fullName = fullName == null ? null : fullName.strip();
            phone = phone == null || phone.isBlank() ? null : phone.strip();
        }
    }
}
