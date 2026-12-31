package com.transportation.booking.order.domain;

import com.transportation.booking.common.api.PageResponse;
import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.common.error.ErrorCodes;
import com.transportation.booking.hold.HoldErrorCodes;
import com.transportation.booking.hold.api.HoldResponse.Seat;
import com.transportation.booking.hold.infra.HoldRepository.HoldRow;
import com.transportation.booking.hold.infra.HoldRepository;
import com.transportation.booking.inventory.api.InitInventoryRequest.RouteStopDto;
import com.transportation.booking.inventory.domain.TripInventory;
import com.transportation.booking.inventory.domain.TripInventoryStatus;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.order.BookingErrorCodes;
import com.transportation.booking.order.api.BookingResponse.Item;
import com.transportation.booking.order.api.BookingResponse.Stop;
import com.transportation.booking.order.api.BookingResponse;
import com.transportation.booking.order.api.BookingSummary;
import com.transportation.booking.order.api.CreateBookingRequest.Passenger;
import com.transportation.booking.order.api.CreateBookingRequest;
import com.transportation.booking.order.infra.BookingRepository.BookingRow;
import com.transportation.booking.order.infra.BookingRepository;
import com.transportation.booking.payment.domain.PaymentService;
import com.transportation.booking.payment.infra.PaymentRepository;
import com.transportation.booking.refund.infra.RefundRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns a customer's live hold into a booking waiting for payment (design §8.5). Lock order: trip inventory
 * (shared), the customer, then the hold. The booking keeps the hold's deadline.
 */
@Service
public class BookingService {

    public record Created(BookingResponse booking, boolean isNew) {
    }

    private final TripInventoryRepository inventories;
    private final HoldRepository holds;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final RefundRepository refunds;
    private final PaymentWindow paymentWindow;
    private final JsonMapper json;
    private final Clock clock;

    public BookingService(TripInventoryRepository inventories, HoldRepository holds, BookingRepository bookings,
            PaymentRepository payments, RefundRepository refunds, PaymentWindow paymentWindow, JsonMapper json,
            Clock clock) {
        this.inventories = inventories;
        this.holds = holds;
        this.bookings = bookings;
        this.payments = payments;
        this.refunds = refunds;
        this.paymentWindow = paymentWindow;
        this.json = json;
        this.clock = clock;
    }

    /** The same key always answers with the booking it made first, even after that booking ended. */
    @Transactional
    public Created create(UUID userId, UUID key, CreateBookingRequest request) {
        Optional<BookingRow> repeated = bookings.findByKey(userId, key);
        if (repeated.isPresent()) {
            return new Created(respond(repeated.get(), now()), false);
        }
        UUID holdId = request.holdId();
        UUID tripId = holds.findOwned(holdId, userId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, HoldErrorCodes.HOLD_NOT_FOUND, "Hold not found.")).tripId();
        TripInventory inventory = inventories.lockForShare(tripId).orElseThrow();
        holds.serializeCustomer(userId, tripId);
        // Read after the locks, as for holds: a double click sees the booking the first click just made.
        Instant now = now();
        repeated = bookings.findByKey(userId, key);
        if (repeated.isPresent()) {
            return new Created(respond(repeated.get(), now), false);
        }
        bookings.findPending(userId, tripId, now).ifPresent(BookingService::refusePending);
        if (inventory.getStatus() == TripInventoryStatus.CANCELLED) {
            // A sale closed after the seats were held does not matter: the customer may still finish.
            throw new ApiException(HttpStatus.CONFLICT, HoldErrorCodes.TRIP_NOT_ON_SALE, "The trip was cancelled.");
        }
        HoldRow hold = holds.lockHold(holdId);
        if (!hold.isLive(now) || !paymentWindow.isOpen(hold.expiresAt(), now)) {
            throw new ApiException(HttpStatus.CONFLICT, HoldErrorCodes.HOLD_EXPIRED,
                    "The hold has ended, or ends too soon to pay.");
        }
        holds.lockSeats(tripId, List.of(), holdId); // the items below refer to them
        List<Item> items = items(holds.seatsOf(holdId), request.passengers());
        List<RouteStopDto> route = List.of(json.readValue(inventory.getRouteStops(), RouteStopDto[].class));
        RouteStopDto pickup = stop(route, request.pickupStopId(), RouteStopDto::isPickup, "pickup");
        RouteStopDto dropoff = stop(route, request.dropoffStopId(), RouteStopDto::isDropoff, "drop-off");
        if (pickup.stopSeq() >= dropoff.stopSeq()) {
            throw invalid("The drop-off stop must come after the pickup stop.");
        }

        long subtotal = items.stream().mapToLong(Item::price).sum();
        BookingRow booking = new BookingRow(UUID.randomUUID(), Codes.booking(), userId, tripId,
                inventory.getProviderId(), holdId, inventory.getDepartureTime(), snapshot(pickup, inventory),
                snapshot(dropoff, inventory), subtotal, 0, subtotal, BookingRow.PENDING_PAYMENT, hold.expiresAt(),
                now, null);
        bookings.insert(booking, key, items);
        bookings.addHistory(booking.id(), null, BookingRow.PENDING_PAYMENT, "CREATED", "CUSTOMER", now);
        return new Created(respond(booking, now), true);
    }

    @Transactional(readOnly = true)
    public BookingResponse get(UUID userId, UUID bookingId) {
        return respond(bookings.findOwned(bookingId, userId).orElseThrow(BookingService::notFound), now());
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingSummary> list(UUID userId, BookingGroup group, int page, int size) {
        Instant now = now();
        return PageResponse.of(bookings.findPage(userId, group, now, page, size), page, size,
                bookings.count(userId, group, now));
    }

    /** Also the answer for other people's bookings. */
    public static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, BookingErrorCodes.BOOKING_NOT_FOUND, "Booking not found.");
    }

    /** The seats belong to this booking until it is paid or ends. */
    public static void refusePending(UUID bookingId) {
        throw new ApiException(HttpStatus.CONFLICT, BookingErrorCodes.BOOKING_PENDING,
                "These seats belong to a booking that waits for payment.", Map.of("bookingId", bookingId));
    }

    private BookingResponse respond(BookingRow booking, Instant now) {
        boolean waiting = booking.isPayable(now);
        return new BookingResponse(booking.id(), booking.code(), booking.tripId(), booking.statusAt(now),
                booking.departureTime(), booking.pickup(), booking.dropoff(), bookings.itemsOf(booking.id()),
                booking.subtotal(), booking.discountAmount(), booking.totalAmount(), booking.createdAt(),
                booking.expiresAt(), waiting ? Duration.between(now, booking.expiresAt()).toSeconds() : 0,
                waiting ? paymentWindow.secondsLeft(booking.expiresAt(), now) : 0, booking.confirmedAt(),
                payments.findLatest(booking.id()).map(payment -> PaymentService.describe(payment, now)).orElse(null),
                refunds.findLatest(booking.id()).orElse(null));
    }

    /** One passenger for every held seat, in the seats' order; the first one listed is whom the provider calls. */
    private static List<Item> items(List<Seat> seats, List<Passenger> passengers) {
        if (passengers.getFirst().phone() == null) {
            throw invalid("The first passenger needs a phone number.");
        }
        if (passengers.size() != seats.size()) {
            throw invalid("Give one passenger for every held seat.");
        }
        Map<UUID, Passenger> bySeat = passengers.stream()
                .collect(Collectors.toMap(Passenger::tripSeatId, Function.identity(), (first, second) -> first));
        return seats.stream().map(seat -> {
            Passenger passenger = bySeat.get(seat.tripSeatId());
            if (passenger == null) {
                throw invalid("Give one passenger for every held seat.");
            }
            return new Item(seat.tripSeatId(), seat.seatCode(), seat.seatClassName(), passenger.fullName(),
                    passenger.phone(), seat.price(), null);
        }).toList();
    }

    private static RouteStopDto stop(List<RouteStopDto> route, UUID stopId, Predicate<RouteStopDto> allowed,
            String kind) {
        return route.stream().filter(s -> s.stopId().equals(stopId) && allowed.test(s)).findFirst()
                .orElseThrow(() -> invalid("Choose a " + kind + " stop of this trip."));
    }

    private static Stop snapshot(RouteStopDto stop, TripInventory inventory) {
        return new Stop(stop.stopId(), stop.name(),
                inventory.getDepartureTime().plus(Duration.ofMinutes(stop.offsetMin())));
    }

    private static ApiException invalid(String detail) {
        return new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR, detail);
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}
