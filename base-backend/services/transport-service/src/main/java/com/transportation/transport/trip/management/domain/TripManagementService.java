package com.transportation.transport.trip.management.domain;

import com.transportation.transport.common.api.PageResponse;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.fleet.domain.FleetErrors;
import com.transportation.transport.trip.TripErrorCodes;
import com.transportation.transport.trip.domain.TripStatus;
import com.transportation.transport.trip.management.TripManagementErrorCodes;
import com.transportation.transport.trip.management.api.ManagedTripResponse;
import com.transportation.transport.trip.management.api.ManagedTripSummary;
import com.transportation.transport.trip.management.api.TripRequest;
import com.transportation.transport.trip.management.domain.TripPlanner.Plan;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import com.transportation.transport.trip.management.infra.ManagedTripQueries.Filter;
import com.transportation.transport.trip.management.infra.ManagedTripQueries.TripLock;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Task 18: a provider's single trips. Only a DRAFT that has not started opening can change (plan T7). */
@Service
public class TripManagementService {

    private static final int DEFAULT_RANGE_DAYS = 30;
    private static final int MAX_RANGE_DAYS = 92;

    private final ManagedTripQueries trips;
    private final TripPlanner planner;
    private final DepartureTimes times;
    private final Clock clock;

    public TripManagementService(ManagedTripQueries trips, TripPlanner planner, DepartureTimes times, Clock clock) {
        this.trips = trips;
        this.planner = planner;
        this.times = times;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<ManagedTripSummary> list(UUID providerId, LocalDate from, LocalDate to, UUID routeId,
            UUID vehicleId, UUID scheduleId, TripStatus status, int page, int size) {
        LocalDate first = from != null ? from : times.localDate(clock.instant());
        LocalDate last = to != null ? to : first.plusDays(DEFAULT_RANGE_DAYS);
        if (last.isBefore(first) || ChronoUnit.DAYS.between(first, last) > MAX_RANGE_DAYS) {
            throw FleetErrors.invalidReference(ErrorCodes.VALIDATION_ERROR, "to",
                    "The end date must be 0 to 92 days after the start date.");
        }
        Filter filter = new Filter(times.toInstant(first, LocalTime.MIDNIGHT),
                times.toInstant(last.plusDays(1), LocalTime.MIDNIGHT), routeId, vehicleId, scheduleId, status);
        long total = trips.count(providerId, filter);
        int pages = (int) Math.ceil(total / (double) size);
        return new PageResponse<>(trips.list(providerId, filter, page, size), page, size, total, pages, page == 0,
                page >= pages - 1);
    }

    @Transactional(readOnly = true)
    public ManagedTripResponse get(UUID providerId, UUID tripId) {
        return trips.find(providerId, tripId).orElseThrow(TripManagementService::notFound);
    }

    @Transactional
    public ManagedTripResponse create(UUID providerId, TripRequest request) {
        Instant departure = futureDeparture(request);
        Plan plan = planner.prepare(providerId, request.routeId(), request.vehicleId(), request.fares());
        planner.requireFree(plan, List.of(departure), null);
        try {
            return get(providerId, planner.insert(providerId, plan, departure, request.fares(), null));
        } catch (DuplicateKeyException sameDeparture) {
            throw TripPlanner.scheduleConflict(List.of(planner.conflict(departure, null)));
        }
    }

    @Transactional
    public ManagedTripResponse update(UUID providerId, UUID tripId, TripRequest request) {
        TripLock trip = trips.lockTrip(providerId, tripId).orElseThrow(TripManagementService::notFound);
        if (trip.status() != TripStatus.DRAFT || trip.openingStarted()) {
            throw notEditable();
        }
        Instant departure = futureDeparture(request);
        Plan plan = planner.prepare(providerId, request.routeId(), request.vehicleId(), request.fares());
        planner.requireFree(plan, List.of(departure), tripId);
        try {
            trips.update(tripId, plan.routeId(), plan.vehicleId(), departure, clock.instant());
        } catch (DuplicateKeyException sameDeparture) {
            throw TripPlanner.scheduleConflict(List.of(planner.conflict(departure, null)));
        }
        trips.replaceFares(tripId, request.fares());
        return get(providerId, tripId);
    }

    /** A frozen DRAFT may already have an inventory in booking-service, so it goes only once nobody can book it. */
    @Transactional
    public void delete(UUID providerId, UUID tripId) {
        TripLock trip = trips.lockTrip(providerId, tripId).orElseThrow(TripManagementService::notFound);
        boolean departed = !trip.departure().isAfter(clock.instant());
        if (trip.status() != TripStatus.DRAFT || (trip.openingStarted() && !departed)) {
            throw notEditable();
        }
        trips.delete(tripId);
    }

    private Instant futureDeparture(TripRequest request) {
        Instant departure = times.toInstant(request.departureDate(), request.departureTime());
        if (!departure.isAfter(clock.instant())) {
            throw FleetErrors.invalidReference(ErrorCodes.VALIDATION_ERROR, "departureTime",
                    "The departure must be in the future.");
        }
        return departure;
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, TripErrorCodes.TRIP_NOT_FOUND, "Trip not found.");
    }

    private static ApiException notEditable() {
        return new ApiException(HttpStatus.CONFLICT, TripManagementErrorCodes.TRIP_NOT_EDITABLE,
                "Only a draft trip whose sale has not started can be changed or deleted.");
    }
}
