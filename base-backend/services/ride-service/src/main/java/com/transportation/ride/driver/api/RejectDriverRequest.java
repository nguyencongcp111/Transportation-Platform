package com.transportation.ride.driver.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RejectDriverRequest(@NotBlank @Size(max = 500) String reason) {
}
