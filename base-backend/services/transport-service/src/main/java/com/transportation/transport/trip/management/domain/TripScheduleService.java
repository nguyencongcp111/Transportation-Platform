package com.transportation.transport.trip.management.domain;

import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.fleet.domain.FleetErrors;
import com.transportation.transport.trip.management.TripManagementErrorCodes;
import com.transportation.transport.trip.management.api.TripScheduleRequest;
import com.transportation.transport.trip.management.api.TripScheduleResponse;
import com.transportation.transport.trip.management.domain.TripPlanner.Plan;
import com.transportation.transport.trip.management.infra.ManagedTripQueries;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates every DRAFT trip of a weekly schedule at once, or none of them (plan T5). */
@Service
public class TripScheduleService {

    private static final int MAX_DAYS = 62;

    private final ManagedTripQueries trips;
    private final TripPlanner planner;
    private final DepartureTimes times;
    private final Clock clock;

    public TripScheduleService(ManagedTripQueries trips, TripPlanner planner, DepartureTimes times, Clock clock) {
        this.trips = trips;
        this.planner = planner;
        this.times = times;
        this.clock = clock;
    }

    @Transactional
    public TripScheduleResponse create(UUID providerId, TripScheduleRequest request) {
        if (request.startDate().isAfter(request.endDate())) {
            throw FleetErrors.invalidReference(TripManagementErrorCodes.START_DATE_AFTER_END_DATE, "startDate",
                    "The start date must not be after the end date.");
        }
        if (ChronoUnit.DAYS.between(request.startDate(), request.endDate()) > MAX_DAYS) {
            throw FleetErrors.invalidReference(ErrorCodes.VALIDATION_ERROR, "endDate",
                    "A schedule can span at most %d days.".formatted(MAX_DAYS));
        }
        Instant now = clock.instant();
        List<LocalDate> dates = ScheduleDates.between(request.startDate(), request.endDate(), request.daysOfWeek())
                .stream().filter(d -> times.toInstant(d, request.departureTime()).isAfter(now)).toList();
        if (dates.isEmpty()) {
            throw FleetErrors.invalidReference(ErrorCodes.VALIDATION_ERROR, "daysOfWeek",
                    "No departure in the future falls on these days.");
        }
        List<Instant> departures = dates.stream().map(d -> times.toInstant(d, request.departureTime())).toList();
        Plan plan = planner.prepare(providerId, request.routeId(), request.vehicleId(), request.fares());
        planner.requireFree(plan, departures, null);
        UUID scheduleId = UUID.randomUUID();
        trips.insertSchedule(scheduleId, providerId, request, now);
        departures.forEach(departure -> planner.insert(providerId, plan, departure, request.fares(), scheduleId));
        return new TripScheduleResponse(scheduleId, dates.size(), dates);
    }
}
