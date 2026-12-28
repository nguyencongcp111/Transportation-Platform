package com.transportation.booking.inventory.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.inventory.InventoryErrorCodes;
import com.transportation.booking.inventory.api.SeatMapResponse;
import com.transportation.booking.inventory.api.SeatMapResponse.Seat;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.inventory.infra.TripSeatRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read-only seat map for the public trip page; takes no locks. */
@Service
public class SeatMapService {

    private final TripInventoryRepository inventories;
    private final TripSeatRepository seats;
    private final Clock clock;
    private final Duration saleCutoff;
    private final int maxSeatsPerBooking;

    public SeatMapService(TripInventoryRepository inventories, TripSeatRepository seats, Clock clock,
            @Value("${booking.sale-cutoff-before-departure:30m}") Duration saleCutoff,
            @Value("${booking.max-passengers-per-booking:5}") int maxSeatsPerBooking) {
        this.inventories = inventories;
        this.seats = seats;
        this.clock = clock;
        this.saleCutoff = saleCutoff;
        this.maxSeatsPerBooking = maxSeatsPerBooking;
    }

    @Transactional(readOnly = true)
    public SeatMapResponse seatMap(UUID tripId) {
        TripInventory inventory = inventories.findById(tripId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, InventoryErrorCodes.TRIP_INVENTORY_NOT_FOUND, "Trip inventory not found."));
        Instant now = clock.instant();
        return new SeatMapResponse(tripId, inventory.getStatus().name(), inventory.isBookable(now, saleCutoff),
                maxSeatsPerBooking, seats.findSeatMap(tripId, now).stream()
                        .map(row -> new Seat(row.getTripSeatId(), row.getSeatCode(), row.getDeck(), row.getRowNo(),
                                row.getColNo(), row.getSeatClassId(), row.getSeatClassName(), row.getPrice(),
                                row.getDisplayStatus()))
                        .toList());
    }
}
