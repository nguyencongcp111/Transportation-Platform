package com.transportation.transport.trip.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.inventory.infra.BookingInventoryClient;
import com.transportation.transport.inventory.infra.InitInventoryPayload;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.infra.TripOpeningQueries;
import com.transportation.transport.trip.infra.TripOpeningQueries.LayoutSeat;
import com.transportation.transport.trip.infra.TripOpeningQueries.TripForOpening;
import com.transportation.transport.trip.infra.TripRepository;
import java.time.Clock;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/**
 * Opens a DRAFT trip for sale: sends the complete sale configuration to booking-service
 * (outside any transaction), then moves the trip to ON_SALE with a conditional update.
 * The sale configuration is frozen from then on (ADR-002 §12).
 */
@Service
public class TripOpeningService {

    private final TripOpeningQueries queries;
    private final TripRepository trips;
    private final BookingInventoryClient booking;
    private final JsonMapper json;
    private final Clock clock;

    public TripOpeningService(TripOpeningQueries queries, TripRepository trips, BookingInventoryClient booking,
            JsonMapper json, Clock clock) {
        this.queries = queries;
        this.trips = trips;
        this.booking = booking;
        this.json = json;
        this.clock = clock;
    }

    public void open(UUID tripId) {
        TripForOpening trip = queries.trip(tripId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                TripErrorCodes.TRIP_NOT_FOUND, "Trip not found."));
        if (!TripStatus.DRAFT.name().equals(trip.status())) {
            throw notOpenable("Only a draft trip can be opened for sale.");
        }
        if (!"APPROVED".equals(trip.providerStatus())) {
            throw notOpenable("The provider is not approved.");
        }
        if (!trip.departureTime().isAfter(clock.instant())) {
            throw notOpenable("The trip has already departed.");
        }
        if (trip.cancellationRules() == null) {
            throw notOpenable("The provider has no cancellation policy.");
        }
        List<LayoutSeat> layout = queries.seats(trip.vehicleId());
        if (layout.isEmpty()) {
            throw notOpenable("The vehicle has no seats.");
        }
        Map<UUID, Long> fares = queries.fares(tripId);
        if (layout.stream().anyMatch(s -> !fares.containsKey(s.seatClassId()))) {
            throw notOpenable("Every seat class of the vehicle needs a fare.");
        }

        InitInventoryPayload payload = new InitInventoryPayload(trip.providerId(), trip.departureTime(),
                layout.stream().map(s -> new InitInventoryPayload.Seat(s.seatId(), s.seatCode(), s.deck(), s.rowNo(),
                        s.colNo(), s.seatClassId(), s.seatClassName(), fares.get(s.seatClassId()))).toList(),
                queries.routeStops(trip.routeId()),
                Arrays.asList(json.readValue(trip.cancellationRules(), InitInventoryPayload.RefundRule[].class)));

        booking.initInventory(tripId, payload);
        trips.changeStatus(tripId, TripStatus.DRAFT, TripStatus.ON_SALE, clock.instant());
    }

    private static ApiException notOpenable(String detail) {
        return new ApiException(HttpStatus.CONFLICT, TripErrorCodes.TRIP_NOT_OPENABLE, detail);
    }
}
