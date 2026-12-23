package com.transportation.transport.fleet.domain;

import com.transportation.transport.common.trip.OpenTripQueries;
import com.transportation.transport.fleet.FleetErrorCodes;
import com.transportation.transport.fleet.api.CreateCustomSeatLayoutRequest;
import com.transportation.transport.fleet.api.CreateSeatLayoutRequest;
import com.transportation.transport.fleet.api.SeatAssignmentsRequest;
import com.transportation.transport.fleet.api.SeatLayoutResponse;
import com.transportation.transport.fleet.api.SeatLayoutSummary;
import com.transportation.transport.fleet.api.SeatRenameRequest;
import com.transportation.transport.fleet.infra.SeatClassQueries;
import com.transportation.transport.fleet.infra.SeatLayoutQueries;
import java.time.Clock;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Plan C10: layouts built from a template or drawn by the provider. Seat classes and seat names are locked while a trip
 * using the layout is on sale (C5).
 */
@Service
public class SeatLayoutService {

    private final SeatLayoutQueries layouts;
    private final SeatClassQueries seatClasses;
    private final OpenTripQueries openTrips;
    private final Clock clock;

    public SeatLayoutService(SeatLayoutQueries layouts, SeatClassQueries seatClasses, OpenTripQueries openTrips,
            Clock clock) {
        this.layouts = layouts;
        this.seatClasses = seatClasses;
        this.openTrips = openTrips;
        this.clock = clock;
    }

    public List<SeatLayoutSummary> list(UUID providerId) {
        return layouts.list(providerId);
    }

    @Transactional(readOnly = true)
    public SeatLayoutResponse get(UUID providerId, UUID layoutId) {
        String name = layouts.name(providerId, layoutId).orElseThrow(SeatLayoutService::notFound);
        return response(layoutId, name);
    }

    @Transactional
    public SeatLayoutResponse create(UUID providerId, CreateSeatLayoutRequest request) {
        SeatLayoutTemplate template = request.templateCode();
        Map<Integer, UUID> decks = request.deckSeatClassIds() == null ? Map.of() : request.deckSeatClassIds();
        for (Integer deck : decks.keySet()) {
            if (deck == null || deck < 1 || deck > template.decks()) {
                throw FleetErrors.invalidReference("VALIDATION_ERROR", "deckSeatClassIds",
                        "The template has no such deck.");
            }
        }
        Set<UUID> owned = seatClasses.owned(providerId, union(request.defaultSeatClassId(), decks.values()));
        if (!owned.contains(request.defaultSeatClassId())) {
            throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_CLASS_NOT_FOUND, "defaultSeatClassId",
                    "Unknown seat class.");
        }
        decks.forEach((deck, id) -> {
            if (!owned.contains(id)) {
                throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_CLASS_NOT_FOUND,
                        "deckSeatClassIds." + deck, "Unknown seat class.");
            }
        });
        UUID layoutId = UUID.randomUUID();
        List<SeatLayoutQueries.NewSeat> seats = template.seats().stream()
                .map(s -> new SeatLayoutQueries.NewSeat(s.seatCode(), s.deck(), s.row(), s.col(),
                        decks.getOrDefault(s.deck(), request.defaultSeatClassId())))
                .toList();
        layouts.insert(providerId, layoutId, request.name().trim(), seats, clock.instant());
        return response(layoutId, request.name().trim());
    }

    @Transactional
    public SeatLayoutResponse createCustom(UUID providerId, CreateCustomSeatLayoutRequest request) {
        requireValidGrid(request);
        UUID seatClassId = request.defaultSeatClassId();
        if (!seatClasses.owned(providerId, Set.of(seatClassId)).contains(seatClassId)) {
            throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_CLASS_NOT_FOUND, "defaultSeatClassId",
                    "Unknown seat class.");
        }
        UUID layoutId = UUID.randomUUID();
        String name = request.name().trim();
        List<SeatLayoutQueries.NewSeat> seats = request.seats().stream()
                .map(s -> new SeatLayoutQueries.NewSeat(s.seatCode(), 1, s.row(), s.col(), seatClassId))
                .toList();
        layouts.insert(providerId, layoutId, name, seats, clock.instant());
        return response(layoutId, name);
    }

    @Transactional
    public SeatLayoutResponse assign(UUID providerId, UUID layoutId, SeatAssignmentsRequest request) {
        String name = layouts.lock(providerId, layoutId).orElseThrow(SeatLayoutService::notFound);
        requireNotOnSale(layoutId);
        Set<String> codes = layouts.seats(layoutId).stream().map(SeatLayoutResponse.Seat::seatCode)
                .collect(Collectors.toSet());
        List<SeatAssignmentsRequest.Assignment> assignments = request.assignments();
        Set<UUID> owned = seatClasses.owned(providerId,
                assignments.stream().map(SeatAssignmentsRequest.Assignment::seatClassId).collect(Collectors.toSet()));
        for (int i = 0; i < assignments.size(); i++) {
            if (!codes.contains(assignments.get(i).seatCode())) {
                throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_NOT_FOUND,
                        "assignments[%d].seatCode".formatted(i), "No such seat in this layout.");
            }
            if (!owned.contains(assignments.get(i).seatClassId())) {
                throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_CLASS_NOT_FOUND,
                        "assignments[%d].seatClassId".formatted(i), "Unknown seat class.");
            }
        }
        Instant now = clock.instant();
        assignments.forEach(a -> layouts.assign(layoutId, a.seatCode(), a.seatClassId()));
        layouts.touch(layoutId, now);
        return response(layoutId, name);
    }

    @Transactional
    public SeatLayoutResponse rename(UUID providerId, UUID layoutId, SeatRenameRequest request) {
        String name = layouts.lock(providerId, layoutId).orElseThrow(SeatLayoutService::notFound);
        requireNotOnSale(layoutId);
        List<String> codes = layouts.seats(layoutId).stream().map(SeatLayoutResponse.Seat::seatCode).toList();
        if (!codes.contains(request.seatCode())) {
            throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_NOT_FOUND, "seatCode",
                    "No such seat in this layout.");
        }
        String newKey = SeatCodes.key(request.newSeatCode());
        if (codes.stream().anyMatch(c -> !c.equals(request.seatCode()) && SeatCodes.key(c).equals(newKey))) {
            throw nameTaken("newSeatCode");
        }
        layouts.rename(layoutId, request.seatCode(), request.newSeatCode());
        layouts.touch(layoutId, clock.instant());
        return response(layoutId, name);
    }

    private static void requireValidGrid(CreateCustomSeatLayoutRequest request) {
        int maxSeats = request.rows() * request.cols();
        List<CreateCustomSeatLayoutRequest.SeatPosition> seats = request.seats();
        if (request.seatCount() > maxSeats) {
            throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_COUNT_EXCEEDS_GRID, "seatCount",
                    "At most %d seats fit in this layout.".formatted(maxSeats)).withProperty("maxSeats", maxSeats);
        }
        if (request.seatCount() != seats.size()) {
            throw invalid("seats", "The number of seats does not match seatCount.");
        }
        Set<List<Integer>> cells = new HashSet<>();
        Set<String> names = new HashSet<>();
        for (int i = 0; i < seats.size(); i++) {
            CreateCustomSeatLayoutRequest.SeatPosition seat = seats.get(i);
            if (seat.row() < 1 || seat.row() > request.rows()) {
                throw invalid("seats[%d].row".formatted(i), "The seat is outside the layout.");
            }
            if (seat.col() < 1 || seat.col() > request.cols()) {
                throw invalid("seats[%d].col".formatted(i), "The seat is outside the layout.");
            }
            if (!cells.add(List.of(seat.row(), seat.col()))) {
                throw invalid("seats[%d]".formatted(i), "Another seat already uses this position.");
            }
            if (!names.add(SeatCodes.key(seat.seatCode()))) {
                throw nameTaken("seats[%d].seatCode".formatted(i));
            }
        }
    }

    private void requireNotOnSale(UUID layoutId) {
        if (openTrips.layoutHasOpenTrips(layoutId)) {
            throw FleetErrors.conflict(FleetErrorCodes.SEAT_LAYOUT_IN_USE,
                    "A trip using this layout is on sale; its seats cannot change.");
        }
    }

    private static RuntimeException invalid(String field, String detail) {
        return FleetErrors.invalidReference("VALIDATION_ERROR", field, detail);
    }

    private static RuntimeException nameTaken(String field) {
        return FleetErrors.invalidReference(FleetErrorCodes.SEAT_CODE_TAKEN, field,
                "Another seat of this layout has this name.");
    }

    private SeatLayoutResponse response(UUID layoutId, String name) {
        List<SeatLayoutResponse.Seat> seats = layouts.seats(layoutId);
        return new SeatLayoutResponse(layoutId, name, seats.size(), openTrips.layoutHasOpenTrips(layoutId), seats);
    }

    private static Set<UUID> union(UUID first, java.util.Collection<UUID> rest) {
        Set<UUID> all = new HashSet<>(rest);
        all.add(first);
        return all;
    }

    private static RuntimeException notFound() {
        return FleetErrors.notFound(FleetErrorCodes.SEAT_LAYOUT_NOT_FOUND, "Seat layout not found.");
    }
}
