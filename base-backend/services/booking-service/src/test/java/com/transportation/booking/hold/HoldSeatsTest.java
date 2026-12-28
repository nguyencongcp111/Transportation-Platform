package com.transportation.booking.hold;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.inventory.SeatHolds;
import com.transportation.booking.support.TestTokens;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HoldSeatsTest extends HoldTestSupport {

    final UUID customer = UUID.randomUUID();
    final UUID other = UUID.randomUUID();

    @Test
    void holdsSeatsForTenMinutes() throws Exception {
        UUID trip = openTrip();
        hold(customer, trip, "B01", "A01")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.holdId").isNotEmpty())
                .andExpect(jsonPath("$.tripId").value(trip.toString()))
                .andExpect(jsonPath("$.expiresAt").value("2026-12-16T03:10:00Z"))
                .andExpect(jsonPath("$.remainingSeconds").value(600))
                .andExpect(jsonPath("$.seats[*].seatCode", contains("A01", "B01")))
                .andExpect(jsonPath("$.seats[1].seatClassName").value("Tầng trên"))
                .andExpect(jsonPath("$.seats[1].price").value(350_000))
                .andExpect(jsonPath("$.seats[1].tripSeatId").value(seatId(trip, "B01").toString()))
                .andExpect(jsonPath("$.subtotal").value(550_000));
        mvc.perform(get("/api/trips/{tripId}/seats", trip))
                .andExpect(jsonPath("$.seats[?(@.status=='HELD')].seatCode", contains("A01", "B01")));
    }

    @Test
    void secondHoldReplacesTheFirst() throws Exception {
        UUID trip = openTrip();
        UUID first = held(customer, trip, "A01", "A02");
        UUID second = held(customer, trip, "A02", "A03");
        assertThat(holdStatus(first)).isEqualTo("RELEASED");
        assertThat(holdStatus(second)).isEqualTo("ACTIVE");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
        assertThat(seatHold(trip, "A01")).isNull();
        assertThat(seatHold(trip, "A02")).isEqualTo(second);
        assertThat(seatHold(trip, "A03")).isEqualTo(second);
    }

    @Test
    void takenSeatIsRefusedWithItsCode() throws Exception {
        UUID trip = openTrip();
        held(customer, trip, "A01");
        hold(other, trip, "A01", "A02")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_UNAVAILABLE"))
                .andExpect(jsonPath("$.unavailableSeats", hasSize(1)))
                .andExpect(jsonPath("$.unavailableSeats[0].seatCode").value("A01"))
                .andExpect(jsonPath("$.unavailableSeats[0].tripSeatId").value(seatId(trip, "A01").toString()));
        assertThat(seatStatus(trip, "A02")).isEqualTo("AVAILABLE");
        assertThat(activeHolds(other, trip)).isZero();
    }

    @Test
    void refusedReplacementKeepsTheOldHold() throws Exception {
        UUID trip = openTrip();
        UUID mine = held(customer, trip, "A02");
        held(other, trip, "A01");
        hold(customer, trip, "A01", "A03").andExpect(status().isConflict());
        assertThat(holdStatus(mine)).isEqualTo("ACTIVE");
        assertThat(seatHold(trip, "A02")).isEqualTo(mine);
        assertThat(seatStatus(trip, "A03")).isEqualTo("AVAILABLE");
    }

    @Test
    void expiredHoldDoesNotBlock() throws Exception {
        UUID trip = openTrip();
        UUID expired = SeatHolds.hold(jdbc, trip, NOW, "ACTIVE", "A01");
        UUID mine = held(customer, trip, "A01");
        assertThat(seatHold(trip, "A01")).isEqualTo(mine).isNotEqualTo(expired);
    }

    @Test
    void ownExpiredHoldDoesNotBlock() throws Exception {
        UUID trip = openTrip();
        UUID expired = SeatHolds.hold(jdbc, trip, customer, NOW.minusSeconds(1), "ACTIVE", "A01");
        held(customer, trip, "A02");
        assertThat(holdStatus(expired)).isEqualTo("RELEASED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("AVAILABLE");
    }

    @Test
    void soldSeatIsRefused() throws Exception {
        UUID trip = openTrip();
        SeatHolds.sell(jdbc, trip, "A01");
        hold(customer, trip, "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_UNAVAILABLE"));
        assertThat(seatStatus(trip, "A01")).isEqualTo("SOLD");
    }

    @Test
    void seatOfAnotherTripIsRefused() throws Exception {
        UUID trip = openTrip();
        UUID elsewhere = seatId(openTrip(), "A01");
        holdIds(customer, trip, List.of(elsewhere)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_UNAVAILABLE"))
                .andExpect(jsonPath("$.unavailableSeats[0].tripSeatId").value(elsewhere.toString()));
    }

    @Test
    void closedOrCutoffTripIsRefused() throws Exception {
        UUID closed = openTrip();
        jdbc.update("update trip_inventory set status = 'SALE_CLOSED' where trip_id = ?", closed);
        hold(customer, closed, "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_ON_SALE"));
        hold(customer, openTrip(Duration.ofMinutes(30)), "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_ON_SALE"));
    }

    @Test
    void unknownTripIsNotFound() throws Exception {
        holdIds(customer, UUID.randomUUID(), List.of(UUID.randomUUID())).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_NOT_FOUND"));
    }

    @Test
    void rejectsBadSeatLists() throws Exception {
        UUID trip = openTrip();
        hold(customer, trip).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        hold(customer, trip, "A01", "A01").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        hold(customer, trip, "A01", "A02", "A03", "A04", "A05", "A06").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("TOO_MANY_PASSENGERS"));
        hold(customer, trip, "A01", "A02", "A03", "A04", "A05").andExpect(status().isCreated());
    }

    @Test
    void needsACustomer() throws Exception {
        String body = "{\"tripId\":\"%s\",\"tripSeatIds\":[\"%s\"]}".formatted(UUID.randomUUID(), UUID.randomUUID());
        mvc.perform(post("/api/holds").contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/holds").contentType(APPLICATION_JSON).content(body)
                        .header("Authorization", TestTokens.bearer(customer, "provider")))
                .andExpect(status().isForbidden());
    }
}
