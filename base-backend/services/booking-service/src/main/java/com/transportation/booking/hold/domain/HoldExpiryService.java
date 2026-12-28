package com.transportation.booking.hold.domain;

import com.transportation.booking.hold.infra.HoldRepository;
import com.transportation.booking.hold.infra.HoldRepository.HoldRow;
import com.transportation.booking.inventory.infra.TripInventoryRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Tidies up holds past their deadline (design §8.8). Nothing depends on it running in time: an overdue hold
 * already counts as free everywhere. Each hold has its own transaction, so one failure does not stop the rest.
 */
@Service
public class HoldExpiryService {

    private static final Logger log = LoggerFactory.getLogger(HoldExpiryService.class);

    private final TripInventoryRepository inventories;
    private final HoldRepository holds;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public HoldExpiryService(TripInventoryRepository inventories, HoldRepository holds,
            PlatformTransactionManager transactions, Clock clock) {
        this.inventories = inventories;
        this.holds = holds;
        this.transaction = new TransactionTemplate(transactions);
        this.clock = clock;
    }

    /** Expires at most {@code limit} overdue holds, oldest deadline first; returns how many it expired. */
    public int expireDue(int limit) {
        Instant now = clock.instant();
        List<HoldRow> due = holds.findDue(now, limit);
        int expired = 0;
        for (HoldRow hold : due) {
            try {
                if (Boolean.TRUE.equals(transaction.execute(tx -> expire(hold.tripId(), hold.id(), now)))) {
                    expired++;
                }
            } catch (RuntimeException e) {
                log.error("Could not expire hold {}; the next run tries again", hold.id(), e);
            }
        }
        return expired;
    }

    private boolean expire(UUID tripId, UUID holdId, Instant now) {
        inventories.lockForShare(tripId);
        if (!holds.expire(holdId, now)) {
            return false; // released or expired by someone else meanwhile
        }
        holds.lockSeats(tripId, List.of(), holdId);
        holds.freeSeats(holdId);
        return true;
    }
}
