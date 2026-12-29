package com.transportation.booking.order;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import com.transportation.booking.hold.domain.HoldExpiryService;
import com.transportation.booking.order.domain.BookingExpiryJob;
import com.transportation.booking.order.domain.BookingExpiryService;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

class BookingExpiryTest extends BookingTestSupport {

    @Autowired
    BookingExpiryService expiry;

    @Autowired
    HoldExpiryService holdExpiry;

    @Autowired
    ApplicationContext context;

    private final UUID customer = UUID.randomUUID();

    /** The database is shared with other test classes; start with nothing due. */
    @BeforeEach
    void nothingDue() {
        jdbc.update("update booking set status = 'EXPIRED' where status = 'PENDING_PAYMENT'");
        jdbc.update("update inventory_hold set status = 'EXPIRED' where status = 'ACTIVE'");
    }

    @Test
    void expiresTheBookingItsHoldAndItsSeats() throws Exception {
        UUID trip = openTrip();
        UUID due = booked(customer, trip, "A01", "A02");
        UUID live = booked(UUID.randomUUID(), trip, "A03");
        endsAt(due, NOW);
        assertThat(expiry.expireDue(100)).isEqualTo(1);
        assertThat(bookingStatus(due)).isEqualTo("EXPIRED");
        assertThat(holdStatus(holdOf(due))).isEqualTo("EXPIRED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
        assertThat(seatHold(trip, "A02")).isNull();
        assertThat(bookingStatus(live)).isEqualTo("PENDING_PAYMENT");
        assertThat(seatStatus(trip, "A03")).isEqualTo("HELD");
        assertThat(jdbc.queryForMap("select * from booking_status_history where booking_id = ? and to_status ="
                + " 'EXPIRED'", due)).containsEntry("from_status", "PENDING_PAYMENT")
                .containsEntry("reason", "HOLD_EXPIRED").containsEntry("actor", "SYSTEM");
        assertThat(expiry.expireDue(100)).as("a second run finds nothing").isZero();
    }

    @Test
    void leavesSeatsTakenBySomeoneElse() throws Exception {
        UUID trip = openTrip();
        UUID due = booked(customer, trip, "A01", "A02");
        endsAt(due, NOW);
        UUID taken = held(UUID.randomUUID(), trip, "A01");
        assertThat(expiry.expireDue(100)).isEqualTo(1);
        assertThat(seatHold(trip, "A01")).isEqualTo(taken);
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(seatStatus(trip, "A02")).isEqualTo("AVAILABLE");
    }

    @Test
    void leavesConfirmedBookings() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        jdbc.update("update booking set status = 'CONFIRMED' where id = ?", booking);
        endsAt(booking, NOW);
        assertThat(expiry.expireDue(100)).isZero();
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
    }

    @Test
    void theHoldJobLeavesBookedHoldsAlone() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        endsAt(booking, NOW);
        assertThat(holdExpiry.expireDue(100)).isZero();
        assertThat(holdStatus(holdOf(booking))).isEqualTo("ACTIVE");
    }

    @Test
    void anOverdueBookingReadsAsExpired() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        endsAt(booking, NOW);
        view(customer, booking).andExpect(jsonPath("$.status").value("EXPIRED"))
                .andExpect(jsonPath("$.remainingSeconds").value(0))
                .andExpect(jsonPath("$.paySecondsLeft").value(0));
        assertThat(bookingStatus(booking)).as("not tidied up yet").isEqualTo("PENDING_PAYMENT");
    }

    @Test
    void theJobIsOffInTests() {
        assertThat(context.getBeanNamesForType(BookingExpiryJob.class)).isEmpty();
    }
}
