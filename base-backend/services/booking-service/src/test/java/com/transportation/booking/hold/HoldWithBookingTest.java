package com.transportation.booking.hold;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.order.BookingTestSupport;
import com.transportation.booking.order.domain.BookingExpiryService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/** What a booking waiting for payment means for the hold behind it. */
class HoldWithBookingTest extends BookingTestSupport {

    @Autowired
    BookingExpiryService expiry;

    private final UUID customer = UUID.randomUUID();

    private void refusedBecauseOf(UUID booking, ResultActions result) throws Exception {
        result.andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("BOOKING_PENDING"))
                .andExpect(jsonPath("$.bookingId").value(booking.toString()));
    }

    @Test
    void aPendingBookingBlocksANewHold() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        refusedBecauseOf(booking, hold(customer, trip, "A02"));
        assertThat(seatHold(trip, "A01")).isEqualTo(holdOf(booking));
        assertThat(holdStatus(holdOf(booking))).isEqualTo("ACTIVE");
        assertThat(seatStatus(trip, "A02")).isEqualTo("AVAILABLE");
    }

    @Test
    void aPendingBookingBlocksGivingSeatsBack() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01", "A02");
        refusedBecauseOf(booking, release(customer, holdOf(booking)));
        refusedBecauseOf(booking, releaseSeats(customer, holdOf(booking), seatIds(trip, "A01")));
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(seatStatus(trip, "A02")).isEqualTo("HELD");
    }

    @Test
    void releasingAnOlderHoldStillChangesNothing() throws Exception {
        UUID trip = openTrip();
        UUID older = held(customer, trip, "A03");
        booked(customer, trip, "A01");
        release(customer, older).andExpect(status().isNoContent());
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
    }

    @Test
    void theHoldTellsHowLongPayingIsPossible() throws Exception {
        UUID trip = openTrip();
        hold(customer, trip, "A01").andExpect(jsonPath("$.remainingSeconds").value(600))
                .andExpect(jsonPath("$.paySecondsLeft").value(540));
    }

    @Test
    void theCurrentHoldNamesItsBooking() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        current(customer, trip).andExpect(jsonPath("$.holdId").value(hold.toString()))
                .andExpect(jsonPath("$.bookingId").value(nullValue()));
        UUID booking = id(create(customer, trip, hold, UUID.randomUUID(), "A01"));
        current(customer, trip).andExpect(jsonPath("$.bookingId").value(booking.toString()));
    }

    @Test
    void anOverdueBookingDoesNotBlock() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        endsAt(booking, NOW);
        UUID again = held(customer, trip, "A01");
        expiry.expireDue(100);
        assertThat(bookingStatus(booking)).isEqualTo("EXPIRED");
        assertThat(seatHold(trip, "A01")).isEqualTo(again);
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(holdStatus(again)).isEqualTo("ACTIVE");
    }
}
