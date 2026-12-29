package com.transportation.booking.order.domain;

import com.transportation.booking.hold.infra.HoldRepository;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import com.transportation.booking.order.infra.BookingRepository;
import com.transportation.booking.order.infra.BookingRepository.BookingRow;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Ends bookings that were not paid in time, with their hold and seats (design §8.8 T2). Like holds, an overdue
 * booking already counts as expired everywhere before this runs. Each booking has its own transaction.
 */
@Service
public class BookingExpiryService {

    private static final Logger log = LoggerFactory.getLogger(BookingExpiryService.class);

    private final TripInventoryRepository inventories;
    private final BookingRepository bookings;
    private final HoldRepository holds;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public BookingExpiryService(TripInventoryRepository inventories, BookingRepository bookings,
            HoldRepository holds, PlatformTransactionManager transactions, Clock clock) {
        this.inventories = inventories;
        this.bookings = bookings;
        this.holds = holds;
        this.transaction = new TransactionTemplate(transactions);
        this.clock = clock;
    }

    /** Expires at most {@code limit} overdue bookings, oldest deadline first; returns how many it expired. */
    public int expireDue(int limit) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        List<BookingRow> due = bookings.findDue(now, limit);
        int expired = 0;
        for (BookingRow booking : due) {
            try {
                if (Boolean.TRUE.equals(transaction.execute(tx -> expire(booking, now)))) {
                    expired++;
                }
            } catch (RuntimeException e) {
                log.error("Could not expire booking {}; the next run tries again", booking.id(), e);
            }
        }
        return expired;
    }

    private boolean expire(BookingRow booking, Instant now) {
        UUID holdId = booking.holdId();
        inventories.lockForShare(booking.tripId());
        if (!bookings.lockDue(booking.id(), now)) {
            return false; // ended meanwhile, or a payment result is being handled: the next run looks again
        }
        bookings.expire(booking.id());
        // The hold may have ended already, when its owner held seats again after the deadline.
        holds.expire(holdId, now);
        holds.lockSeats(booking.tripId(), List.of(), holdId);
        holds.freeSeats(holdId);
        bookings.addHistory(booking.id(), BookingRow.PENDING_PAYMENT, BookingRow.EXPIRED, "HOLD_EXPIRED", "SYSTEM",
                now);
        return true;
    }
}
