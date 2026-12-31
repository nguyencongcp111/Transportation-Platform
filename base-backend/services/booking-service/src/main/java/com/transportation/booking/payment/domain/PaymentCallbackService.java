package com.transportation.booking.payment.domain;

import com.transportation.booking.common.error.ApiException;
import com.transportation.booking.hold.api.HoldResponse.Seat;
import com.transportation.booking.hold.infra.HoldRepository;
import com.transportation.booking.inventory.domain.TripInventory;
import com.transportation.booking.inventory.domain.TripInventoryStatus;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.order.api.BookingResponse.Item;
import com.transportation.booking.order.domain.Codes;
import com.transportation.booking.order.infra.BookingRepository;
import com.transportation.booking.order.infra.BookingRepository.BookingRow;
import com.transportation.booking.payment.PaymentErrorCodes;
import com.transportation.booking.payment.infra.PaymentRepository;
import com.transportation.booking.payment.infra.PaymentRepository.PaymentRow;
import com.transportation.booking.refund.infra.RefundRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applies a payment result (design §7.4, §7.5, §8.7). Money that arrives is always recorded; it confirms the
 * booking only while the booking still waits and its hold still owns every seat, and is refunded otherwise. Lock
 * order: trip inventory (shared), booking, hold, seats, payment, refund.
 */
@Service
public class PaymentCallbackService {

    private static final Logger log = LoggerFactory.getLogger(PaymentCallbackService.class);

    private final TripInventoryRepository inventories;
    private final BookingRepository bookings;
    private final HoldRepository holds;
    private final PaymentRepository payments;
    private final RefundRepository refunds;
    private final Clock clock;

    public PaymentCallbackService(TripInventoryRepository inventories, BookingRepository bookings,
            HoldRepository holds, PaymentRepository payments, RefundRepository refunds, Clock clock) {
        this.inventories = inventories;
        this.bookings = bookings;
        this.holds = holds;
        this.payments = payments;
        this.refunds = refunds;
        this.clock = clock;
    }

    /** {@code rawBody} is kept as received. A repeated event changes nothing. */
    @Transactional
    public void handle(PaymentCallback callback, String rawBody) {
        PaymentRow payment = payments.find(callback.paymentId()).filter(known -> matches(known, callback))
                .orElseThrow(() -> {
                    log.error("Payment callback {} does not match payment {}", callback.eventId(),
                            callback.paymentId());
                    return new ApiException(HttpStatus.BAD_REQUEST, PaymentErrorCodes.CALLBACK_MISMATCH,
                            "The callback does not match a payment.");
                });
        if (!payments.addTransaction(payment.id(), PaymentRepository.CALLBACK, callback.eventId(), rawBody, null,
                now())) {
            return;
        }
        UUID tripId = bookings.tripOf(payment.bookingId());
        TripInventory inventory = inventories.lockForShare(tripId).orElseThrow();
        BookingRow booking = bookings.lock(payment.bookingId());
        Instant now = now(); // after the locks: waiting must not make a late payment look punctual

        boolean changed = switch (callback.result()) {
            case SUCCEEDED -> payments.succeed(payment.id(), callback.gatewayTransactionRef(),
                    callback.occurredAt(), now);
            case FAILED -> payments.end(payment.id(), "FAILED", "DECLINED", now);
            case EXPIRED -> payments.end(payment.id(), "EXPIRED", null, now);
        };
        if (!changed) {
            log.warn("Ignored result {} for payment {}, which already has one", callback.result(), payment.id());
            return;
        }
        if (callback.result() != PaymentCallback.Result.SUCCEEDED) {
            return;
        }
        if (inventory.getStatus() != TripInventoryStatus.CANCELLED && booking.isPayable(now)
                && ownsItsSeats(booking, now)) {
            confirm(booking, now);
        } else {
            refund(booking, inventory, payment, now);
        }
    }

    private static boolean matches(PaymentRow payment, PaymentCallback callback) {
        // The reference is unknown while the gateway's answer to our request is still on its way.
        return payment.amount() == callback.amount() && (payment.gatewayTransactionRef() == null
                || payment.gatewayTransactionRef().equals(callback.gatewayTransactionRef()));
    }

    private boolean ownsItsSeats(BookingRow booking, Instant now) {
        if (!holds.lockHold(booking.holdId()).isLive(now)) {
            return false;
        }
        holds.lockSeats(booking.tripId(), List.of(), booking.holdId());
        Set<UUID> held = holds.seatsOf(booking.holdId()).stream().map(Seat::tripSeatId).collect(Collectors.toSet());
        return held.equals(bookings.itemsOf(booking.id()).stream().map(Item::tripSeatId).collect(Collectors.toSet()));
    }

    private void confirm(BookingRow booking, Instant now) {
        bookings.confirm(booking.id(), now);
        for (Item item : bookings.itemsOf(booking.id())) {
            bookings.giveTicket(booking.id(), item.tripSeatId(), Codes.ticket());
        }
        holds.convert(booking.holdId());
        bookings.addHistory(booking.id(), BookingRow.PENDING_PAYMENT, BookingRow.CONFIRMED, "PAYMENT_SUCCEEDED",
                "PAYMENT_GATEWAY", now);
    }

    private void refund(BookingRow booking, TripInventory inventory, PaymentRow payment, Instant now) {
        String reason;
        if (BookingRow.CONFIRMED.equals(booking.status())) {
            reason = "DUPLICATE_PAYMENT";
        } else if (inventory.getStatus() == TripInventoryStatus.CANCELLED) {
            reason = "TRIP_CANCELLED";
        } else {
            reason = "LATE_PAYMENT";
        }
        refunds.insert(payment.id(), booking.id(), payment.amount(), reason, now);
        log.info("Payment {} for booking {} is to be refunded: {}", payment.id(), booking.id(), reason);
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}
