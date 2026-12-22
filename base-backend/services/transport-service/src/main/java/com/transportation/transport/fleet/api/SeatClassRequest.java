package com.transportation.transport.fleet.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Plan C9: up to ten amenities of 1-40 characters each. */
public record SeatClassRequest(@NotBlank @Size(max = 50) String name,
        @Size(max = 10) List<@NotBlank @Size(max = 40) String> amenities) {
}
