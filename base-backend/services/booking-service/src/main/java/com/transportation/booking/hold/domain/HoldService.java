package com.transportation.booking.hold.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.common.error.ErrorCodes;
import com.transportation.booking.hold.HoldErrorCodes;
import com.transportation.booking.hold.api.HoldResponse;
import com.transportation.booking.hold.api.HoldResponse.Seat;
import com.transportation.booking.hold.infra.HoldRepository;
import com.transportation.booking.hold.infra.HoldRepository.HoldRow;
import com.transportation.booking.hold.infra.HoldRepository.UnavailableSeat;
import com.transportation.booking.inventory.InventoryErrorCodes;
import com.transportation.booking.inventory.domain.TripInventory;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.order.domain.BookingService;
import com.transportation.booking.order.domain.PaymentWindow;
import com.transportation.booking.order.infra.BookingRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Temporary holds (design §7.2, §8.4). Lock order: trip inventory (shared), the customer, their hold, then
 * seats by id. A hold counts until expiresAt and not a moment longer, whether or not the expiry job has run.
 * While a booking made from it waits for payment, its seats cannot be changed or given back.
 */
@Service
public class HoldService {

    private final TripInventoryRepository inventories;
    private final HoldRepository holds;
    private final BookingRepository bookings;
    private final PaymentWindow paymentWindow;
    private final Clock clock;
    private final Duration holdDuration;
    private final Duration saleCutoff;
    private final int maxSeats;

    public HoldService(TripInventoryRepository inventories, HoldRepository holds, BookingRepository bookings,
            PaymentWindow paymentWindow, Clock clock,
            @Value("${booking.hold-duration}") Duration holdDuration,
            @Value("${booking.sale-cutoff-before-departure}") Duration saleCutoff,
            @Value("${booking.max-passengers-per-booking}") int maxSeats) {
        this.inventories = inventories;
        this.holds = holds;
        this.bookings = bookings;
        this.paymentWindow = paymentWindow;
        this.clock = clock;
        this.holdDuration = holdDuration;
        this.saleCutoff = saleCutoff;
        this.maxSeats = maxSeats;
    }

    /** Holds all of the seats or none, replacing the customer's earlier hold on this trip. */
    @Transactional
    public HoldResponse hold(UUID userId, UUID tripId, List<UUID> tripSeatIds) {
        requireSeatList(tripSeatIds);
        TripInventory inventory = inventories.lockForShare(tripId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, InventoryErrorCodes.TRIP_INVENTORY_NOT_FOUND, "Trip inventory not found."));
        holds.serializeCustomer(userId, tripId);
        // Read after the locks: time spent waiting for them must not count as hold time. Whole milliseconds,
        // because PostgreSQL drops nanoseconds: the deadline reads back exactly as it was answered.
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        bookings.findPending(userId, tripId, now).ifPresent(BookingService::refusePending);
        if (!inventory.isBookable(now, saleCutoff)) {
            throw new ApiException(HttpStatus.CONFLICT, HoldErrorCodes.TRIP_NOT_ON_SALE,
                    "The trip is not on sale.");
        }

        UUID previous = holds.releaseActive(userId, tripId).orElse(null);
        holds.lockSeats(tripId, tripSeatIds, previous);
        if (previous != null) {
            holds.freeSeats(previous);
        }
        UUID holdId = UUID.randomUUID();
        Instant expiresAt = now.plus(holdDuration);
        holds.insert(holdId, tripId, userId, expiresAt, tripSeatIds.size(), now);
        holds.takeFreeSeats(holdId, tripId, tripSeatIds, now);

        List<UnavailableSeat> missing = holds.missingFrom(holdId, tripId, tripSeatIds);
        if (!missing.isEmpty()) {
            // Rolls everything back: the earlier hold stays as it was.
            throw new ApiException(HttpStatus.CONFLICT, HoldErrorCodes.SEAT_UNAVAILABLE,
                    "Some seats are no longer available.", Map.of("unavailableSeats", missing));
        }
        return HoldResponse.of(holdId, tripId, expiresAt, now, holds.seatsOf(holdId),
                paymentWindow.secondsLeft(expiresAt, now), null);
    }

    /** The customer's live hold on this trip, if any. */
    @Transactional(readOnly = true)
    public Optional<HoldResponse> current(UUID userId, UUID tripId) {
        Instant now = clock.instant();
        return holds.findLive(userId, tripId, now).map(hold -> respond(hold, now,
                bookings.findPending(userId, tripId, now).orElse(null)));
    }

    /** Gives all seats back. Releasing a hold that already ended changes nothing. */
    @Transactional
    public void release(UUID userId, UUID holdId) {
        HoldRow hold = lockOwned(userId, holdId);
        refuseWhenBooked(userId, hold, clock.instant());
        if (holds.release(holdId)) {
            holds.lockSeats(hold.tripId(), List.of(), holdId);
            holds.freeSeats(holdId);
        }
    }

    /**
     * Gives some seats back and keeps the rest until the same deadline: dropping a seat must not buy time.
     * Empty when no seat is left, which releases the hold.
     */
    @Transactional
    public Optional<HoldResponse> releaseSeats(UUID userId, UUID holdId, List<UUID> tripSeatIds) {
        HoldRow hold = lockOwned(userId, holdId);
        Instant now = clock.instant();
        if (!hold.isLive(now)) {
            throw new ApiException(HttpStatus.CONFLICT, HoldErrorCodes.HOLD_EXPIRED, "The hold has ended.");
        }
        refuseWhenBooked(userId, hold, now);
        holds.lockSeats(hold.tripId(), List.of(), holdId);
        Set<UUID> held = holds.seatsOf(holdId).stream().map(Seat::tripSeatId).collect(Collectors.toSet());
        Set<UUID> dropped = Set.copyOf(tripSeatIds);
        if (dropped.isEmpty() || !held.containsAll(dropped)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR,
                    "Choose seats that belong to this hold.");
        }
        holds.freeSeats(holdId, dropped);
        if (dropped.size() == held.size()) {
            holds.release(holdId);
            return Optional.empty();
        }
        holds.setSeatCount(holdId, held.size() - dropped.size());
        return Optional.of(respond(hold, now, null));
    }

    /** Takes the locks in the usual order and returns the hold as it is then; 404 also for other people's. */
    private HoldRow lockOwned(UUID userId, UUID holdId) {
        UUID tripId = holds.findOwned(holdId, userId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, HoldErrorCodes.HOLD_NOT_FOUND, "Hold not found.")).tripId();
        inventories.lockForShare(tripId);
        holds.serializeCustomer(userId, tripId);
        return holds.lockHold(holdId);
    }

    /** Only a live hold can be behind a pending booking, and a customer has one live hold per trip. */
    private void refuseWhenBooked(UUID userId, HoldRow hold, Instant now) {
        if (hold.isLive(now)) {
            bookings.findPending(userId, hold.tripId(), now).ifPresent(BookingService::refusePending);
        }
    }

    private HoldResponse respond(HoldRow hold, Instant now, UUID bookingId) {
        return HoldResponse.of(hold.id(), hold.tripId(), hold.expiresAt(), now, holds.seatsOf(hold.id()),
                paymentWindow.secondsLeft(hold.expiresAt(), now), bookingId);
    }

    private void requireSeatList(List<UUID> tripSeatIds) {
        if (tripSeatIds.isEmpty() || new HashSet<>(tripSeatIds).size() != tripSeatIds.size()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR,
                    "Choose at least one seat, each only once.");
        }
        if (tripSeatIds.size() > maxSeats) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, HoldErrorCodes.TOO_MANY_PASSENGERS,
                    "A booking takes at most %d seats.".formatted(maxSeats));
        }
    }
}
