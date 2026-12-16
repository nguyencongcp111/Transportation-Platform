package com.transportation.booking.inventory.domain;

import com.transportation.booking.inventory.api.AvailabilityBatchResponse;
import com.transportation.booking.inventory.api.AvailabilityBatchResponse.Item;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.inventory.infra.TripSeatRepository;
import com.transportation.booking.inventory.infra.TripSeatRepository.TripSeatCount;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Point-in-time seat availability for trip search. A trip is bookable only while its inventory is
 * OPEN and departure is more than the sale cutoff away; otherwise it reports 0 seats.
 */
@Service
public class AvailabilityService {

    private final TripInventoryRepository inventories;
    private final TripSeatRepository seats;
    private final Clock clock;
    private final Duration saleCutoff;

    public AvailabilityService(TripInventoryRepository inventories, TripSeatRepository seats, Clock clock,
            @Value("${booking.sale-cutoff-before-departure:30m}") Duration saleCutoff) {
        this.inventories = inventories;
        this.seats = seats;
        this.clock = clock;
        this.saleCutoff = saleCutoff;
    }

    @Transactional(readOnly = true)
    public AvailabilityBatchResponse availability(Set<UUID> tripIds) {
        Map<UUID, TripInventory> byTrip = inventories.findAllById(tripIds).stream()
                .collect(Collectors.toMap(TripInventory::getTripId, Function.identity()));
        Map<UUID, Long> available = seats.countByTripIdInAndStatus(tripIds, TripSeatStatus.AVAILABLE).stream()
                .collect(Collectors.toMap(TripSeatCount::getTripId, TripSeatCount::getSeats));
        Instant now = clock.instant();
        return new AvailabilityBatchResponse(tripIds.stream().map(tripId -> {
            TripInventory inventory = byTrip.get(tripId);
            if (inventory == null) {
                return new Item(tripId, "NOT_INITIALIZED", 0);
            }
            boolean bookable = inventory.getStatus() == TripInventoryStatus.OPEN
                    && now.isBefore(inventory.getDepartureTime().minus(saleCutoff));
            int count = bookable ? available.getOrDefault(tripId, 0L).intValue() : 0;
            return new Item(tripId, inventory.getStatus().name(), count);
        }).toList());
    }
}
