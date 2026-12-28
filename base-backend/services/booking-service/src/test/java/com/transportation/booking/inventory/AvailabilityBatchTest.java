package com.transportation.booking.inventory;

import static com.transportation.booking.inventory.InventoryRequests.TOKEN;
import static com.transportation.booking.inventory.InventoryRequests.init;
import static com.transportation.booking.inventory.InventoryRequests.seat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.FixedClockConfig;
import com.transportation.booking.TestcontainersConfiguration;
import java.sql.Timestamp;
import java.time.Duration;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class AvailabilityBatchTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    UUID openTrip(Duration fromNow, int seats) throws Exception {
        UUID tripId = UUID.randomUUID();
        String seatsJson = IntStream.rangeClosed(1, seats)
                .mapToObj(i -> seat(UUID.randomUUID(), "A%02d".formatted(i), 200_000))
                .collect(Collectors.joining(","));
        mvc.perform(put("/internal/trips/{tripId}/inventory", tripId).header("X-Internal-Token", TOKEN)
                        .contentType(APPLICATION_JSON)
                        .content(init(FixedClockConfig.NOW.plus(fromNow).toString(), seatsJson, true)))
                .andExpect(status().isCreated());
        return tripId;
    }

    ResultActions batch(String body) throws Exception {
        return mvc.perform(post("/internal/inventory/availability/batch").header("X-Internal-Token", TOKEN)
                .contentType(APPLICATION_JSON).content(body));
    }

    static String ids(UUID... tripIds) {
        return "{\"tripIds\":[" + java.util.Arrays.stream(tripIds).map(id -> "\"" + id + "\"")
                .collect(Collectors.joining(",")) + "]}";
    }

    static String item(UUID tripId, String field) {
        return "$.items[?(@.tripId=='" + tripId + "')]." + field;
    }

    @Test
    void countsAvailableSeatsPerTrip() throws Exception {
        UUID a = openTrip(Duration.ofDays(1), 3);
        UUID b = openTrip(Duration.ofDays(1), 2);
        jdbc.update("update trip_seat set status = 'SOLD' where id = (select id from trip_seat where trip_id = ? limit 1)", a);
        batch(ids(a, b))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath(item(a, "availableSeats")).value(2))
                .andExpect(jsonPath(item(a, "inventoryStatus")).value("OPEN"))
                .andExpect(jsonPath(item(b, "availableSeats")).value(2));
    }

    @Test
    void heldSeatWithLiveHoldIsNotFree() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1), 3);
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "ACTIVE", "A01");
        batch(ids(trip)).andExpect(jsonPath(item(trip, "availableSeats")).value(2));
    }

    @Test
    void heldSeatWithExpiredHoldCountsAsFree() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1), 3);
        // expires_at == now is already expired (design §6.3: expiresAt <= now no longer holds the seat).
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW, "ACTIVE", "A01");
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "RELEASED", "A02");
        batch(ids(trip)).andExpect(jsonPath(item(trip, "availableSeats")).value(3));
    }

    @Test
    void secondActiveHoldForSameCustomerAndTripIsRejectedBySchema() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1), 1);
        UUID customer = UUID.randomUUID();
        String insert = "insert into inventory_hold (id, trip_id, user_id, status, expires_at, seat_count, created_at)"
                + " values (?, ?, ?, 'ACTIVE', ?, 1, ?)";
        Timestamp at = Timestamp.from(FixedClockConfig.NOW);
        jdbc.update(insert, UUID.randomUUID(), trip, customer, at, at);
        assertThatThrownBy(() -> jdbc.update(insert, UUID.randomUUID(), trip, customer, at, at))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownTripIsNotInitialized() throws Exception {
        UUID unknown = UUID.randomUUID();
        batch(ids(unknown))
                .andExpect(jsonPath(item(unknown, "inventoryStatus")).value("NOT_INITIALIZED"))
                .andExpect(jsonPath(item(unknown, "availableSeats")).value(0));
    }

    @Test
    void closedOrCancelledTripHasZero() throws Exception {
        UUID closed = openTrip(Duration.ofDays(1), 2);
        UUID cancelled = openTrip(Duration.ofDays(1), 2);
        jdbc.update("update trip_inventory set status = 'SALE_CLOSED' where trip_id = ?", closed);
        jdbc.update("update trip_inventory set status = 'CANCELLED' where trip_id = ?", cancelled);
        batch(ids(closed, cancelled))
                .andExpect(jsonPath(item(closed, "availableSeats")).value(0))
                .andExpect(jsonPath(item(closed, "inventoryStatus")).value("SALE_CLOSED"))
                .andExpect(jsonPath(item(cancelled, "availableSeats")).value(0));
    }

    @Test
    void cutoffThirtyMinutesBeforeDeparture() throws Exception {
        UUID atCutoff = openTrip(Duration.ofMinutes(30), 2);
        UUID justAfter = openTrip(Duration.ofMinutes(30).plusSeconds(1), 2);
        batch(ids(atCutoff, justAfter))
                .andExpect(jsonPath(item(atCutoff, "availableSeats")).value(0))
                .andExpect(jsonPath(item(justAfter, "availableSeats")).value(2));
    }

    @Test
    void rejectsMoreThan200Ids() throws Exception {
        UUID[] many = IntStream.range(0, 201).mapToObj(i -> UUID.randomUUID()).toArray(UUID[]::new);
        batch(ids(many)).andExpect(status().isUnprocessableContent());
    }

    @Test
    void requiresInternalToken() throws Exception {
        mvc.perform(post("/internal/inventory/availability/batch").contentType(APPLICATION_JSON)
                        .content(ids(UUID.randomUUID())))
                .andExpect(status().isUnauthorized());
    }
}
