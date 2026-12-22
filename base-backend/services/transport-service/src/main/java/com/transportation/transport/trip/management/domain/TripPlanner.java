package com.transportation.transport.trip.management.domain;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.fleet.FleetErrorCodes;
import com.transportation.transport.fleet.domain.FleetErrors;
import com.transportation.transport.fleet.domain.VehicleStatus;
import com.transportation.transport.fleet.infra.VehicleQueries;
import com.transportation.transport.route.RouteErrorCodes;
import com.transportation.transport.trip.management.TripManagementErrorCodes;
import com.transportation.transport.trip.management.api.FareRequest;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import com.transportation.transport.trip.management.infra.ManagedTripQueries.Busy;
import com.transportation.transport.trip.management.infra.ManagedTripQueries.RouteRow;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Checks shared by single trips, weekly schedules and opening for sale. Lock order: trip (if any), route, vehicle.
 * The vehicle row lock serializes everything that plans the same vehicle (plan T4).
 */
@Component
@Transactional(propagation = Propagation.MANDATORY)
public class TripPlanner {

    public record Plan(UUID routeId, UUID vehicleId, int durationMin) {
    }

    /** {@code tripId} is the existing trip in the way, or null when two runs of one schedule overlap. */
    public record Conflict(LocalDate date, @JsonFormat(pattern = "HH:mm") LocalTime departureTime, UUID tripId) {
    }

    private final ManagedTripQueries trips;
    private final VehicleQueries vehicles;
    private final DepartureTimes times;
    private final Clock clock;

    public TripPlanner(ManagedTripQueries trips, VehicleQueries vehicles, DepartureTimes times, Clock clock) {
        this.trips = trips;
        this.vehicles = vehicles;
        this.times = times;
        this.clock = clock;
    }

    public Plan prepare(UUID providerId, UUID routeId, UUID vehicleId, List<FareRequest> fares) {
        RouteRow route = trips.shareRoute(providerId, routeId).orElseThrow(() ->
                FleetErrors.invalidReference(RouteErrorCodes.ROUTE_NOT_FOUND, "routeId", "Unknown route."));
        if (!route.active()) {
            throw FleetErrors.invalidReference(TripManagementErrorCodes.ROUTE_INACTIVE, "routeId",
                    "The route is not in use.");
        }
        VehicleQueries.VehicleRow vehicle = vehicles.lock(providerId, vehicleId).orElseThrow(() ->
                FleetErrors.invalidReference(FleetErrorCodes.VEHICLE_NOT_FOUND, "vehicleId", "Unknown vehicle."));
        if (vehicle.status() != VehicleStatus.ACTIVE) {
            throw FleetErrors.invalidReference(TripManagementErrorCodes.VEHICLE_INACTIVE, "vehicleId",
                    "The vehicle is not in use.");
        }
        List<ValidationError> fareErrors = FareRules.validate(trips.seatClassIds(vehicle.layoutId()), fares);
        if (!fareErrors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR,
                    "One or more fields are invalid.").withProperty("errors", fareErrors);
        }
        return new Plan(routeId, vehicleId, trips.durationMin(routeId));
    }

    /** {@code departures} in ascending order. */
    public void requireFree(Plan plan, List<Instant> departures, UUID excludeTripId) {
        List<Conflict> conflicts = conflicts(plan, departures, excludeTripId);
        if (!conflicts.isEmpty()) {
            throw scheduleConflict(conflicts);
        }
    }

    public List<Conflict> conflicts(Plan plan, List<Instant> departures, UUID excludeTripId) {
        long seconds = 60L * plan.durationMin();
        List<Busy> busy = trips.busy(plan.vehicleId(), departures.getFirst(),
                departures.getLast().plusSeconds(seconds), excludeTripId);
        List<Conflict> conflicts = new ArrayList<>();
        for (int i = 0; i < departures.size(); i++) {
            Instant departure = departures.get(i);
            Instant arrival = departure.plusSeconds(seconds);
            UUID existing = busy.stream()
                    .filter(b -> b.departure().isBefore(arrival) && b.arrival().isAfter(departure))
                    .map(Busy::tripId).findFirst().orElse(null);
            boolean overlapsPrevious = i > 0 && departures.get(i - 1).plusSeconds(seconds).isAfter(departure);
            if (existing != null || overlapsPrevious) {
                conflicts.add(conflict(departure, existing));
            }
        }
        return conflicts;
    }

    public UUID insert(UUID providerId, Plan plan, Instant departure, List<FareRequest> fares, UUID scheduleId) {
        UUID tripId = UUID.randomUUID();
        trips.insert(tripId, providerId, scheduleId, plan.routeId(), plan.vehicleId(), departure, clock.instant());
        trips.replaceFares(tripId, fares);
        return tripId;
    }

    Conflict conflict(Instant departure, UUID existing) {
        return new Conflict(times.localDate(departure), times.localTime(departure), existing);
    }

    static ApiException scheduleConflict(List<Conflict> conflicts) {
        return new ApiException(HttpStatus.CONFLICT, TripManagementErrorCodes.VEHICLE_SCHEDULE_CONFLICT,
                "The vehicle already has a trip at that time.").withProperty("conflicts", conflicts);
    }
}
