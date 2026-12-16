package com.transportation.booking.inventory.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.inventory.InventoryErrorCodes;
import com.transportation.booking.inventory.api.InitInventoryRequest;
import com.transportation.booking.inventory.api.InitInventoryResponse;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.inventory.infra.TripSeatRepository;
import java.time.Clock;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Initializes the seat inventory of a trip, idempotently per tripId: a repeated or concurrent
 * request returns the existing inventory, and a cancelled trip is never reopened.
 */
@Service
public class InventoryInitService {

    private final TripInventoryRepository inventories;
    private final TripSeatRepository seats;
    private final TransactionTemplate tx;
    private final JsonMapper json;
    private final Clock clock;

    public InventoryInitService(TripInventoryRepository inventories, TripSeatRepository seats,
            PlatformTransactionManager transactionManager, JsonMapper json, Clock clock) {
        this.inventories = inventories;
        this.seats = seats;
        this.tx = new TransactionTemplate(transactionManager);
        this.json = json;
        this.clock = clock;
    }

    public InitInventoryResponse init(UUID tripId, InitInventoryRequest request) {
        try {
            return tx.execute(status -> create(tripId, request));
        } catch (DataIntegrityViolationException concurrentInit) {
            // Another request created it first: answer like a repeated request.
            return tx.execute(status -> existing(inventories.findById(tripId).orElseThrow()));
        }
    }

    private InitInventoryResponse create(UUID tripId, InitInventoryRequest request) {
        var current = inventories.findById(tripId);
        if (current.isPresent()) {
            return existing(current.get());
        }
        TripInventory inventory = TripInventory.open(tripId, request.providerId(), request.departureTime(),
                json.writeValueAsString(request.routeStops()), json.writeValueAsString(request.cancellationPolicy()),
                clock.instant());
        inventories.saveAndFlush(inventory);
        seats.saveAllAndFlush(request.seats().stream()
                .map(s -> TripSeat.available(tripId, s.seatId(), s.seatCode(), s.deck(), s.rowNo(), s.colNo(),
                        s.seatClassId(), s.seatClassName(), s.price()))
                .toList());
        return new InitInventoryResponse(tripId, inventory.getStatus().name(), request.seats().size(), true);
    }

    private InitInventoryResponse existing(TripInventory inventory) {
        if (inventory.getStatus() == TripInventoryStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, InventoryErrorCodes.TRIP_INVENTORY_CANCELLED,
                    "The trip has been cancelled; its inventory cannot be opened again.");
        }
        return new InitInventoryResponse(inventory.getTripId(), inventory.getStatus().name(),
                seats.countByTripId(inventory.getTripId()), false);
    }
}
