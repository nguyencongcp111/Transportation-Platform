package com.transportation.transport.catalog.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Plan C3. */
public record CreateStopRequest(@NotBlank @Size(max = 150) String name, @NotBlank @Size(max = 100) String province,
        @Size(max = 255) String address) {
}
