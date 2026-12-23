package com.transportation.transport.trip.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.fleet.domain.VehicleStatus;
import com.transportation.transport.fleet.infra.SeatLayoutQueries;
import com.transportation.transport.fleet.infra.VehicleQueries;
import com.transportation.transport.fleet.infra.VehicleQueries.VehicleRow;
import com.transportation.transport.inventory.infra.InitInventoryPayload;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.infra.TripOpeningQueries;
import com.transportation.transport.trip.infra.TripOpeningQueries.LayoutSeat;
import com.transportation.transport.trip.infra.TripOpeningQueries.TripForOpening;
import com.transportation.transport.trip.management.domain.TripPlanner;
import com.transportation.transport.trip.management.domain.TripPlanner.Plan;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import com.transportation.transport.trip.management.infra.ManagedTripQueries.RouteRow;
import java.time.Clock;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * First step of opening (plan T8): under row locks (trip, route, vehicle, layout) checks the trip, marks it as
 * opening and takes the snapshot for booking-service. Once the marker is committed, catalog edits of the route,
 * vehicle and layout are refused, so a later retry sends exactly the same configuration. The marker is never
 * removed on failure: after a timeout booking-service may already hold this snapshot. A retry therefore treats the
 * trip as already sold on this route and vehicle: retiring either, or a conflict created later, does not stop it.
 */
@Component
public class TripOpeningPreparation {

    private final TripOpeningQueries queries;
    private final ManagedTripQueries trips;
    private final VehicleQueries vehicles;
    private final SeatLayoutQueries layouts;
    private final TripPlanner planner;
    private final JsonMapper json;
    private final Clock clock;

    public TripOpeningPreparation(TripOpeningQueries queries, ManagedTripQueries trips, VehicleQueries vehicles,
            SeatLayoutQueries layouts, TripPlanner planner, JsonMapper json, Clock clock) {
        this.queries = queries;
        this.trips = trips;
        this.vehicles = vehicles;
        this.layouts = layouts;
        this.planner = planner;
        this.json = json;
        this.clock = clock;
    }

    /** The configuration to send, or empty when the trip is already on sale. */
    @Transactional
    public Optional<InitInventoryPayload> freeze(UUID tripId) {
        queries.lock(tripId);
        TripForOpening trip = queries.trip(tripId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                TripErrorCodes.TRIP_NOT_FOUND, "Trip not found."));
        if (TripStatus.ON_SALE.name().equals(trip.status())) {
            return Optional.empty();
        }
        if (!TripStatus.DRAFT.name().equals(trip.status())) {
            throw notOpenable("NOT_DRAFT", "Only a draft trip can be opened for sale.");
        }
        if (!"APPROVED".equals(trip.providerStatus())) {
            throw notOpenable("PROVIDER_NOT_APPROVED", "The provider is not approved.");
        }
        if (!trip.departureTime().isAfter(clock.instant())) {
            throw notOpenable("DEPARTED", "The trip has already departed.");
        }
        if (trip.cancellationRules() == null) {
            throw notOpenable("NO_CANCELLATION_POLICY", "The provider has no cancellation policy.");
        }
        RouteRow route = trips.shareRoute(trip.providerId(), trip.routeId()).orElseThrow();
        if (!trip.openingStarted() && !route.active()) {
            throw notOpenable("ROUTE_INACTIVE", "The route is not in use.");
        }
        VehicleRow vehicle = vehicles.lock(trip.providerId(), trip.vehicleId()).orElseThrow();
        if (!trip.openingStarted() && vehicle.status() != VehicleStatus.ACTIVE) {
            throw notOpenable("VEHICLE_INACTIVE", "The vehicle is not in use.");
        }
        layouts.lock(trip.providerId(), vehicle.layoutId());
        List<LayoutSeat> seats = queries.seats(trip.vehicleId());
        if (seats.isEmpty()) {
            throw notOpenable("NO_SEATS", "The vehicle has no seats.");
        }
        Map<UUID, Long> fares = queries.fares(tripId);
        if (seats.stream().anyMatch(s -> !fares.containsKey(s.seatClassId()))) {
            throw notOpenable("MISSING_FARE", "Every seat class of the vehicle needs a fare.");
        }
        Plan plan = new Plan(trip.routeId(), trip.vehicleId(), trips.durationMin(trip.routeId()));
        if (!trip.openingStarted() && !planner.conflicts(plan, List.of(trip.departureTime()), tripId).isEmpty()) {
            throw notOpenable("VEHICLE_CONFLICT", "The vehicle has another trip at that time.");
        }
        // Classes the vehicle no longer has would show customers a price nobody can buy.
        queries.keepFares(tripId, seats.stream().map(LayoutSeat::seatClassId).distinct().toList());
        queries.markOpening(tripId, clock.instant());
        return Optional.of(new InitInventoryPayload(trip.providerId(), trip.departureTime(),
                seats.stream().map(s -> new InitInventoryPayload.Seat(s.seatId(), s.seatCode(), s.deck(), s.rowNo(),
                        s.colNo(), s.seatClassId(), s.seatClassName(), fares.get(s.seatClassId()))).toList(),
                queries.routeStops(trip.routeId()),
                Arrays.asList(json.readValue(trip.cancellationRules(), InitInventoryPayload.RefundRule[].class))));
    }

    private static ApiException notOpenable(String reason, String detail) {
        return new ApiException(HttpStatus.CONFLICT, TripErrorCodes.TRIP_NOT_OPENABLE, detail)
                .withProperty("reason", reason);
    }
}
