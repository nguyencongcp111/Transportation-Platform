package com.transportation.transport.trip.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.inventory.infra.BookingInventoryClient;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.infra.TripRepository;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import java.time.Clock;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Opens a DRAFT trip for sale in three steps (plan T8): freeze and snapshot the configuration in a transaction,
 * send it to booking-service outside any transaction, then move the trip to ON_SALE. Safe to call again after a
 * failure: booking-service answers an inventory it already has.
 */
@Service
public class TripOpeningService {

    private final TripOpeningPreparation preparation;
    private final BookingInventoryClient booking;
    private final TripRepository trips;
    private final ManagedTripQueries managedTrips;
    private final Clock clock;

    public TripOpeningService(TripOpeningPreparation preparation, BookingInventoryClient booking, TripRepository trips,
            ManagedTripQueries managedTrips, Clock clock) {
        this.preparation = preparation;
        this.booking = booking;
        this.trips = trips;
        this.managedTrips = managedTrips;
        this.clock = clock;
    }

    /** Opens the trip only if it belongs to the provider. */
    public void openFor(UUID providerId, UUID tripId) {
        if (managedTrips.find(providerId, tripId).isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, TripErrorCodes.TRIP_NOT_FOUND, "Trip not found.");
        }
        open(tripId);
    }

    public void open(UUID tripId) {
        preparation.freeze(tripId).ifPresent(payload -> {
            booking.initInventory(tripId, payload);
            // No row changes when a parallel request for the same trip got here first: it is on sale either way.
            trips.changeStatus(tripId, TripStatus.DRAFT, TripStatus.ON_SALE, clock.instant());
        });
    }
}
