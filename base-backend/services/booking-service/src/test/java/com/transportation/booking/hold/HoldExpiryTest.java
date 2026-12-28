package com.transportation.booking.hold;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.hold.domain.HoldExpiryJob;
import com.transportation.booking.hold.domain.HoldExpiryService;
import com.transportation.booking.inventory.SeatHolds;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

class HoldExpiryTest extends HoldTestSupport {

    @Autowired
    HoldExpiryService expiry;

    @Autowired
    ApplicationContext context;

    /** The database is shared with other test classes; start with nothing due. */
    @BeforeEach
    void nothingDue() {
        jdbc.update("update inventory_hold set status = 'EXPIRED' where status = 'ACTIVE'");
    }

    @Test
    void expiresDueHoldsAndFreesSeats() throws Exception {
        UUID trip = openTrip();
        UUID due = SeatHolds.hold(jdbc, trip, NOW, "ACTIVE", "A01", "A02");
        UUID live = SeatHolds.hold(jdbc, trip, NOW.plusSeconds(60), "ACTIVE", "A03");
        assertThat(expiry.expireDue(100)).isEqualTo(1);
        assertThat(holdStatus(due)).isEqualTo("EXPIRED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
        assertThat(seatHold(trip, "A02")).isNull();
        assertThat(holdStatus(live)).isEqualTo("ACTIVE");
        assertThat(seatHold(trip, "A03")).isEqualTo(live);
        assertThat(expiry.expireDue(100)).as("a second run finds nothing").isZero();
    }

    @Test
    void leavesSeatsTakenByANewHold() throws Exception {
        UUID trip = openTrip();
        UUID due = SeatHolds.hold(jdbc, trip, NOW, "ACTIVE", "A01", "A02");
        UUID taken = held(UUID.randomUUID(), trip, "A01");
        assertThat(expiry.expireDue(100)).isEqualTo(1);
        assertThat(holdStatus(due)).isEqualTo("EXPIRED");
        assertThat(seatHold(trip, "A01")).isEqualTo(taken);
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(seatStatus(trip, "A02")).isEqualTo("AVAILABLE");
    }

    @Test
    void ignoresReleasedAndConvertedHolds() throws Exception {
        UUID trip = openTrip();
        UUID released = SeatHolds.hold(jdbc, trip, NOW, "RELEASED");
        UUID converted = SeatHolds.hold(jdbc, trip, NOW, "CONVERTED", "A01");
        SeatHolds.sell(jdbc, trip, "A01");
        assertThat(expiry.expireDue(100)).isZero();
        assertThat(holdStatus(released)).isEqualTo("RELEASED");
        assertThat(holdStatus(converted)).isEqualTo("CONVERTED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("SOLD");
    }

    @Test
    void respectsTheLimit() throws Exception {
        UUID trip = openTrip();
        SeatHolds.hold(jdbc, trip, NOW, "ACTIVE", "A01");
        SeatHolds.hold(jdbc, trip, NOW.minusSeconds(1), "ACTIVE", "A02");
        SeatHolds.hold(jdbc, trip, NOW.minusSeconds(2), "ACTIVE", "A03");
        assertThat(expiry.expireDue(2)).isEqualTo(2);
        assertThat(seatStatus(trip, "A01")).as("the newest waits for the next run").isEqualTo("HELD");
        assertThat(expiry.expireDue(2)).isEqualTo(1);
    }

    @Test
    void theJobIsOffInTests() {
        assertThat(context.getBeanNamesForType(HoldExpiryJob.class)).isEmpty();
    }
}
