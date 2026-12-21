package com.transportation.transport.provider.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code expectedVersion} is the application version the administrator reviewed. */
public record RejectProviderRequest(@NotBlank @Size(max = 500) String reason, @NotNull Long expectedVersion) {
}
