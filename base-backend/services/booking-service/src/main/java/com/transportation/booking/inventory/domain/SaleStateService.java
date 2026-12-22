package com.transportation.booking.inventory.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.inventory.InventoryErrorCodes;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import java.time.Clock;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** OPEN ⇄ SALE_CLOSED at the provider's request (design §6.2). Idempotent; a cancelled trip never reopens. */
@Service
public class SaleStateService {

    private final TripInventoryRepository inventories;
    private final Clock clock;

    public SaleStateService(TripInventoryRepository inventories, Clock clock) {
        this.inventories = inventories;
        this.clock = clock;
    }

    @Transactional
    public TripInventoryStatus change(UUID tripId, UUID providerId, TripInventoryStatus target) {
        TripInventory inventory = inventories.lockByTripId(tripId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, InventoryErrorCodes.TRIP_INVENTORY_NOT_FOUND, "Trip inventory not found."));
        if (!inventory.getProviderId().equals(providerId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, InventoryErrorCodes.INVENTORY_PROVIDER_MISMATCH,
                    "The trip belongs to another provider.");
        }
        if (inventory.getStatus() == TripInventoryStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, InventoryErrorCodes.TRIP_INVENTORY_CANCELLED,
                    "The trip has been cancelled; its sale state cannot change.");
        }
        inventory.changeSaleState(target, clock.instant());
        return inventory.getStatus();
    }
}
