package com.transportation.transport.provider.api;

import com.transportation.transport.provider.domain.ProviderStatus;
import java.util.UUID;

/** The provider's home page; {@code trips} counts only trips that have not departed. */
public record ProviderOverviewResponse(UUID providerId, String name, ProviderStatus status, Trips trips, Usage routes,
        Usage vehicles) {

    public record Trips(int onSale, int saleClosed, int draft) {
    }

    public record Usage(int active, int total) {
    }
}
