package com.transportation.booking.order;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.order.domain.PaymentWindow;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class CreateBookingTest extends BookingTestSupport {

    private final UUID customer = UUID.randomUUID();

    private int bookingsOf(UUID user) {
        return jdbc.queryForObject("select count(*) from booking where user_id = ?", Integer.class, user);
    }

    private void holdEndsAt(UUID holdId, Instant deadline) {
        jdbc.update("update inventory_hold set expires_at = ? where id = ?", Timestamp.from(deadline), holdId);
    }

    private void refused(ResultActions result) throws Exception {
        result.andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void createsAPendingBookingFromTheHold() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "B01");
        UUID booking = id(create(customer, trip, hold, UUID.randomUUID(), "A01", "B01")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.tripId").value(trip.toString()))
                .andExpect(jsonPath("$.bookingCode").value(matchesPattern("^TP[2-9A-HJKMNP-Z]{8}$")))
                .andExpect(jsonPath("$.subtotal").value(550_000))
                .andExpect(jsonPath("$.discountAmount").value(0))
                .andExpect(jsonPath("$.totalAmount").value(550_000))
                .andExpect(jsonPath("$.expiresAt").value(NOW.plusSeconds(600).toString()))
                .andExpect(jsonPath("$.remainingSeconds").value(600))
                .andExpect(jsonPath("$.paySecondsLeft").value(540))
                .andExpect(jsonPath("$.confirmedAt").value(nullValue()))
                .andExpect(jsonPath("$.items[0].seatCode").value("A01"))
                .andExpect(jsonPath("$.items[0].passengerName").value("Khách 1"))
                .andExpect(jsonPath("$.items[0].passengerPhone").value("0901234567"))
                .andExpect(jsonPath("$.items[0].ticketCode").value(nullValue()))
                .andExpect(jsonPath("$.items[1].seatCode").value("B01"))
                .andExpect(jsonPath("$.items[1].seatClassName").value("Tầng trên"))
                .andExpect(jsonPath("$.items[1].price").value(350_000))
                .andExpect(jsonPath("$.items[1].passengerPhone").value(nullValue())));
        assertThat(holdStatus(hold)).isEqualTo("ACTIVE");
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(jdbc.queryForList("select from_status, to_status, actor from booking_status_history"
                + " where booking_id = ?", booking)).singleElement().satisfies(row -> {
                    assertThat(row.get("from_status")).isNull();
                    assertThat(row.get("to_status")).isEqualTo("PENDING_PAYMENT");
                    assertThat(row.get("actor")).isEqualTo("CUSTOMER");
                });
    }

    @Test
    void copiesTheChosenStopsWithTheirTimes() throws Exception {
        UUID trip = openTrip();
        Instant departure = NOW.plus(Duration.ofDays(1));
        create(customer, trip, held(customer, trip, "A01"), UUID.randomUUID(), "A01")
                .andExpect(jsonPath("$.departureTime").value(departure.toString()))
                .andExpect(jsonPath("$.pickup.stopId").value(PICKUP))
                .andExpect(jsonPath("$.pickup.name").value("Bến xe Mỹ Đình"))
                .andExpect(jsonPath("$.pickup.time").value(departure.toString()))
                .andExpect(jsonPath("$.dropoff.name").value("Bến xe Niệm Nghĩa"))
                .andExpect(jsonPath("$.dropoff.time").value(departure.plus(Duration.ofMinutes(120)).toString()));
    }

    @Test
    void repeatingTheKeyReturnsTheSameBooking() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        UUID key = UUID.randomUUID();
        UUID first = id(create(customer, trip, hold, key, "A01").andExpect(status().isCreated()));
        assertThat(id(create(customer, trip, hold, key, "A01").andExpect(status().isOk()))).isEqualTo(first);
        assertThat(bookingsOf(customer)).isEqualTo(1);
    }

    @Test
    void repeatingTheKeyWorksAfterTheHoldEnded() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        UUID key = UUID.randomUUID();
        UUID first = id(create(customer, trip, hold, key, "A01").andExpect(status().isCreated()));
        endsAt(first, NOW);
        assertThat(id(create(customer, trip, hold, key, "A01").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EXPIRED")))).isEqualTo(first);
    }

    @Test
    void anotherKeyForTheSameHoldPointsToTheBooking() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        UUID first = id(create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isCreated()));
        create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_PENDING"))
                .andExpect(jsonPath("$.bookingId").value(first.toString()));
    }

    @Test
    void refusesAHoldThatEnded() throws Exception {
        UUID trip = openTrip();
        UUID overdue = held(customer, trip, "A01");
        holdEndsAt(overdue, NOW);
        create(customer, trip, overdue, UUID.randomUUID(), "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
        UUID released = held(customer, trip, "A02");
        release(customer, released);
        create(customer, trip, released, UUID.randomUUID(), "A02").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
        assertThat(bookingsOf(customer)).isZero();
    }

    @Test
    void refusesWhenThereIsNoTimeLeftToPay() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        holdEndsAt(hold, NOW.plusSeconds(60));
        create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("HOLD_EXPIRED"));
        assertThat(bookingsOf(customer)).isZero();
        holdEndsAt(hold, NOW.plusSeconds(61));
        create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isCreated())
                .andExpect(jsonPath("$.paySecondsLeft").value(1));
    }

    @Test
    void aMarginAsLongAsTheHoldStopsStartup() {
        Duration minute = Duration.ofMinutes(1);
        assertThatThrownBy(() -> new PaymentWindow(minute, minute)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("booking.hold-duration")
                .hasMessageContaining("booking.payment-deadline-margin");
    }

    @Test
    void hidesOtherPeoplesHolds() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        create(UUID.randomUUID(), trip, hold, UUID.randomUUID(), "A01").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("HOLD_NOT_FOUND"));
    }

    @Test
    void passengersMustMatchTheHeldSeats() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "A02");
        refused(create(customer, trip, hold, UUID.randomUUID(), "A01"));
        refused(create(customer, trip, hold, UUID.randomUUID(), "A01", "A02", "A03"));
        refused(create(customer, trip, hold, UUID.randomUUID(), "A01", "A01"));
        refused(create(customer, trip, hold, UUID.randomUUID(), "A01", "A03"));
        refused(send(customer, UUID.randomUUID().toString(), body(hold, PICKUP, DROPOFF)));
        assertThat(bookingsOf(customer)).isZero();
    }

    @Test
    void checksPassengerDetails() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01", "A02");
        UUID a01 = seatId(trip, "A01");
        String second = passenger(seatId(trip, "A02"), "Khách 2", null);
        for (String first : new String[] {passenger(a01, "   ", "0901234567"),
                passenger(a01, "a".repeat(101), "0901234567"), passenger(a01, "Khách 1", "123"),
                passenger(a01, "Khách 1", null), passenger(a01, "Khách 1", "  ")}) {
            refused(send(customer, UUID.randomUUID().toString(), body(hold, PICKUP, DROPOFF, first, second)));
        }
        send(customer, UUID.randomUUID().toString(), body(hold, PICKUP, DROPOFF,
                passenger(a01, "  Nguyễn Thị Ánh  ", " 0901234567 "), second)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.items[0].passengerName").value("Nguyễn Thị Ánh"))
                .andExpect(jsonPath("$.items[0].passengerPhone").value("0901234567"));
    }

    @Test
    void checksTheStops() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        String who = passenger(seatId(trip, "A01"), "Khách 1", "0901234567");
        refused(send(customer, UUID.randomUUID().toString(), body(hold, DROPOFF, DROPOFF, who)));
        refused(send(customer, UUID.randomUUID().toString(), body(hold, PICKUP, PICKUP, who)));
        refused(send(customer, UUID.randomUUID().toString(), body(hold, UUID.randomUUID().toString(), DROPOFF, who)));
        jdbc.update("update trip_inventory set route_stops = replace(route_stops::text, 'false', 'true')::jsonb"
                + " where trip_id = ?", trip);
        refused(send(customer, UUID.randomUUID().toString(), body(hold, DROPOFF, PICKUP, who)));
        send(customer, UUID.randomUUID().toString(), body(hold, PICKUP, DROPOFF, who)).andExpect(status().isCreated());
    }

    @Test
    void aClosedSaleStillLetsTheHolderBook() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        jdbc.update("update trip_inventory set status = 'SALE_CLOSED' where trip_id = ?", trip);
        create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isCreated());
    }

    @Test
    void aCancelledTripCannotBeBooked() throws Exception {
        UUID trip = openTrip();
        UUID hold = held(customer, trip, "A01");
        jdbc.update("update trip_inventory set status = 'CANCELLED' where trip_id = ?", trip);
        create(customer, trip, hold, UUID.randomUUID(), "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_ON_SALE"));
    }

    @Test
    void theKeyIsRequired() throws Exception {
        UUID trip = openTrip();
        String body = body(held(customer, trip, "A01"), PICKUP, DROPOFF,
                passenger(seatId(trip, "A01"), "Khách 1", "0901234567"));
        send(customer, null, body).andExpect(status().isBadRequest());
        send(customer, "abc", body).andExpect(status().isBadRequest());
    }

    @Test
    void onlyTheOwnerSeesTheBooking() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        view(customer, booking).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.bookingId").value(booking.toString()))
                .andExpect(jsonPath("$.items[0].seatCode").value("A01"));
        view(UUID.randomUUID(), booking).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("BOOKING_NOT_FOUND"));
        mvc.perform(get("/api/bookings/{id}", booking)).andExpect(status().isUnauthorized());
    }
}
