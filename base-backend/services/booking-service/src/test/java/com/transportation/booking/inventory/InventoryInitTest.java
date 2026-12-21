package com.transportation.booking.inventory;

import static com.transportation.booking.inventory.InventoryRequests.TOKEN;
import static com.transportation.booking.inventory.InventoryRequests.init;
import static com.transportation.booking.inventory.InventoryRequests.seat;
import static com.transportation.booking.inventory.InventoryRequests.threeSeats;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.TestcontainersConfiguration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class InventoryInitTest {

    static final String DEPARTURE = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ResultActions putInventory(UUID tripId, String body) throws Exception {
        return mvc.perform(put("/internal/trips/{tripId}/inventory", tripId)
                .header("X-Internal-Token", TOKEN).contentType(APPLICATION_JSON).content(body));
    }

    int seatCount(UUID tripId) {
        return jdbc.queryForObject("select count(*) from trip_seat where trip_id = ?", Integer.class, tripId);
    }

    @Test
    void createsInventoryAndSeats() throws Exception {
        UUID tripId = UUID.randomUUID();
        putInventory(tripId, init(DEPARTURE, threeSeats(250_000), true))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tripId").value(tripId.toString()))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.seatCount").value(3))
                .andExpect(jsonPath("$.created").value(true));
        assertThat(seatCount(tripId)).isEqualTo(3);
        assertThat(jdbc.queryForObject("select count(*) from trip_seat where trip_id = ? and status = 'AVAILABLE'",
                Integer.class, tripId)).isEqualTo(3);
        assertThat(jdbc.queryForObject("select status from trip_inventory where trip_id = ?", String.class, tripId))
                .isEqualTo("OPEN");
        // snapshots are real JSON arrays, not JSON strings containing escaped JSON
        assertThat(jdbc.queryForObject("select jsonb_typeof(route_stops) || ',' || jsonb_typeof(cancellation_policy)"
                + " from trip_inventory where trip_id = ?", String.class, tripId)).isEqualTo("array,array");
        assertThat(jdbc.queryForObject("select route_stops -> 1 ->> 'name' from trip_inventory where trip_id = ?",
                String.class, tripId)).isEqualTo("Bến xe Niệm Nghĩa");
    }

    @Test
    void repeatedInitIsIdempotent() throws Exception {
        UUID tripId = UUID.randomUUID();
        String body = init(DEPARTURE, threeSeats(250_000), true);
        putInventory(tripId, body).andExpect(status().isCreated());
        putInventory(tripId, body)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created").value(false))
                .andExpect(jsonPath("$.seatCount").value(3));
        assertThat(seatCount(tripId)).isEqualTo(3);
    }

    @Test
    void concurrentInitCreatesOnce() throws Exception {
        UUID tripId = UUID.randomUUID();
        String body = init(DEPARTURE, threeSeats(250_000), true);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            results.add(pool.submit(() -> {
                start.await();
                return putInventory(tripId, body).andReturn().getResponse().getStatus();
            }));
        }
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : results) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses).containsExactlyInAnyOrder(201, 200);
        assertThat(seatCount(tripId)).isEqualTo(3);
    }

    @Test
    void cancelledTripCannotBeReinitialized() throws Exception {
        UUID tripId = UUID.randomUUID();
        jdbc.update("""
                insert into trip_inventory (trip_id, provider_id, departure_time, status, route_stops,
                    cancellation_policy, created_at, updated_at)
                values (?, ?, now(), 'CANCELLED', '[]'::jsonb, '[]'::jsonb, now(), now())""",
                tripId, InventoryRequests.PROVIDER);
        putInventory(tripId, init(DEPARTURE, threeSeats(250_000), true))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_CANCELLED"));
        assertThat(seatCount(tripId)).isZero();
    }

    @Test
    void validatesSeatsAndStops() throws Exception {
        UUID seatId = UUID.randomUUID();
        String duplicateSeats = seat(seatId, "A01", 250_000) + "," + seat(seatId, "A02", 250_000);
        putInventory(UUID.randomUUID(), init(DEPARTURE, duplicateSeats, true))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        putInventory(UUID.randomUUID(), init(DEPARTURE, seat(UUID.randomUUID(), "A01", 0), true))
                .andExpect(status().isUnprocessableContent());
        putInventory(UUID.randomUUID(), init(DEPARTURE, threeSeats(250_000), false))
                .andExpect(status().isUnprocessableContent());
    }
}
