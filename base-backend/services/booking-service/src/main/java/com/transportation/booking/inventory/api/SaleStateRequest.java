package com.transportation.booking.inventory.api;

import com.transportation.booking.inventory.domain.TripInventoryStatus;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/** {@code providerId} must match the provider that opened the trip (ADR-002 §18). */
public record SaleStateRequest(@NotNull UUID providerId, @NotNull Target status) {

    /** The only states a provider can choose; cancelling is a separate operation. */
    public enum Target {
        OPEN(TripInventoryStatus.OPEN), SALE_CLOSED(TripInventoryStatus.SALE_CLOSED);

        private final TripInventoryStatus inventoryStatus;

        Target(TripInventoryStatus inventoryStatus) {
            this.inventoryStatus = inventoryStatus;
        }

        public TripInventoryStatus inventoryStatus() {
            return inventoryStatus;
        }
    }
}
