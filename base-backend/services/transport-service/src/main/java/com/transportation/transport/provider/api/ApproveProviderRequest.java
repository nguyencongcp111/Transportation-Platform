package com.transportation.transport.provider.api;

import jakarta.validation.constraints.NotNull;

/** {@code expectedVersion} is the application version the administrator reviewed. */
public record ApproveProviderRequest(@NotNull Long expectedVersion) {
}
