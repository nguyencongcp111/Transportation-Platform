package com.transportation.booking.hold;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.inventory.SeatHolds;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CurrentHoldTest extends HoldTestSupport {

    final UUID customer = UUID.randomUUID();
    final UUID other = UUID.randomUUID();

    @Test
    void currentReturnsMyActiveHold() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "B01");
        current(customer, trip)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.holdId").value(hold.toString()))
                .andExpect(jsonPath("$.tripId").value(trip.toString()))
                .andExpect(jsonPath("$.expiresAt").value("2026-12-16T03:10:00Z"))
                .andExpect(jsonPath("$.remainingSeconds").value(600))
                .andExpect(jsonPath("$.seats[*].seatCode", contains("A01", "B01")))
                .andExpect(jsonPath("$.subtotal").value(550_000));
    }

    @Test
    void currentIsEmptyWithoutHold() throws Exception {
        current(customer, openTrip()).andExpect(status().isNoContent());
        current(customer, UUID.randomUUID()).andExpect(status().isNoContent());
    }

    @Test
    void currentIgnoresExpiredHold() throws Exception {
        UUID trip = openTrip();
        SeatHolds.hold(jdbc, trip, customer, NOW, "ACTIVE", "A01");
        current(customer, trip).andExpect(status().isNoContent());
    }

    @Test
    void currentCountsDownFromTheServerClock() throws Exception {
        UUID trip = openTrip();
        SeatHolds.hold(jdbc, trip, customer, NOW.plusMillis(90_900), "ACTIVE", "A01");
        current(customer, trip).andExpect(jsonPath("$.remainingSeconds").value(90));
    }

    @Test
    void currentIsPerCustomer() throws Exception {
        UUID trip = openTrip();
        held(customer, trip, "A01");
        current(other, trip).andExpect(status().isNoContent());
    }

    @Test
    void releaseFreesTheSeats() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "A02");
        release(customer, hold).andExpect(status().isNoContent());
        assertThat(holdStatus(hold)).isEqualTo("RELEASED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
        assertThat(seatStatus(trip, "A02")).isEqualTo("AVAILABLE");
        assertThat(seatHold(trip, "A01")).isNull();
        current(customer, trip).andExpect(status().isNoContent());
        held(other, trip, "A01");
    }

    @Test
    void releaseTwiceIsFine() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        release(customer, hold).andExpect(status().isNoContent());
        UUID theirs = held(other, trip, "A01");
        release(customer, hold).andExpect(status().isNoContent());
        assertThat(seatHold(trip, "A01")).isEqualTo(theirs);
    }

    @Test
    void cannotReleaseSomeoneElsesHold() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        release(other, hold).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("HOLD_NOT_FOUND"));
        releaseSeats(other, hold, seatIds(trip, "A01")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("HOLD_NOT_FOUND"));
        release(customer, UUID.randomUUID()).andExpect(status().isNotFound());
        assertThat(seatHold(trip, "A01")).isEqualTo(hold);
    }

    @Test
    void releaseSomeSeatsKeepsTheDeadline() throws Exception {
        UUID trip = openTrip();
        UUID hold = SeatHolds.hold(jdbc, trip, customer, NOW.plusSeconds(120), "ACTIVE", "A01", "A02", "A03", "A04");
        releaseSeats(customer, hold, seatIds(trip, "A01", "A03"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.holdId").value(hold.toString()))
                .andExpect(jsonPath("$.seats[*].seatCode", contains("A02", "A04")))
                .andExpect(jsonPath("$.remainingSeconds").value(120))
                .andExpect(jsonPath("$.subtotal").value(400_000));
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
        assertThat(seatStatus(trip, "A03")).isEqualTo("AVAILABLE");
        assertThat(seatHold(trip, "A02")).isEqualTo(hold);
        assertThat(jdbc.queryForObject("select seat_count from inventory_hold where id = ?", Integer.class, hold))
                .isEqualTo(2);
    }

    @Test
    void releasingEverySeatReleasesTheHold() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "A02");
        releaseSeats(customer, hold, seatIds(trip, "A02", "A01")).andExpect(status().isNoContent());
        assertThat(holdStatus(hold)).isEqualTo("RELEASED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
    }

    @Test
    void releasingASeatOutsideTheHoldFails() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "A02");
        releaseSeats(customer, hold, seatIds(trip, "A01", "A03")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        assertThat(seatHold(trip, "A01")).isEqualTo(hold);
    }

    @Test
    void releasingSeatsNeedsAtLeastOne() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        releaseSeats(customer, hold, List.of()).andExpect(status().is4xxClientError());
        assertThat(seatHold(trip, "A01")).isEqualTo(hold);
    }

    @Test
    void releasingSeatsOfADeadHoldFails() throws Exception {
        UUID trip = openTrip();
        UUID expired = SeatHolds.hold(jdbc, trip, customer, NOW, "ACTIVE", "A01");
        releaseSeats(customer, expired, seatIds(trip, "A01")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
        UUID released = held(customer, trip, "A02");
        release(customer, released);
        releaseSeats(customer, released, seatIds(trip, "A02")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
    }

    @Test
    void needsAToken() throws Exception {
        mvc.perform(get("/api/holds/current").param("tripId", UUID.randomUUID().toString()))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/holds/{id}", UUID.randomUUID())).andExpect(status().isUnauthorized());
    }
}
