package com.transportation.transport.trip.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.inventory.infra.BookingInventoryClient;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.infra.TripRepository;
import com.transportation.transport.trip.management.api.ManagedTripResponse;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import java.time.Clock;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Closes and reopens a sale (plan T10): booking-service first, then the trip. booking-service is called even when
 * the trip already has the wanted state, so repeating a request repairs a half-finished change.
 */
@Service
public class TripSaleService {

    private final ManagedTripQueries managedTrips;
    private final BookingInventoryClient booking;
    private final TripRepository trips;
    private final Clock clock;

    public TripSaleService(ManagedTripQueries managedTrips, BookingInventoryClient booking, TripRepository trips,
            Clock clock) {
        this.managedTrips = managedTrips;
        this.booking = booking;
        this.trips = trips;
        this.clock = clock;
    }

    public void changeSaleState(UUID providerId, UUID tripId, SaleState target) {
        ManagedTripResponse trip = managedTrips.find(providerId, tripId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, TripErrorCodes.TRIP_NOT_FOUND, "Trip not found."));
        boolean inSale = trip.status() == TripStatus.ON_SALE || trip.status() == TripStatus.SALE_CLOSED;
        boolean reopensTooLate = target == SaleState.OPEN && !trip.departureAt().isAfter(clock.instant());
        if (!inSale || reopensTooLate) {
            throw new ApiException(HttpStatus.CONFLICT, TripErrorCodes.TRIP_SALE_STATE_NOT_CHANGEABLE,
                    "The sale of this trip cannot be opened or closed now.");
        }
        booking.changeSaleState(tripId, providerId, target);
        TripStatus from = target == SaleState.OPEN ? TripStatus.SALE_CLOSED : TripStatus.ON_SALE;
        trips.changeStatus(tripId, from, target.tripStatus(), clock.instant());
    }
}
