package com.transportation.transport.trip;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.StubBooking;
import com.transportation.transport.support.TestJwtConfig;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Plan T8: from the moment opening starts, nothing booking-service was told can change. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class OpeningFreezeTest {

    static final StubBooking booking = new StubBooking();
    static final StubBooking.Reply OPENED = new StubBooking.Reply(200,
            "{\"tripId\":\"x\",\"status\":\"OPEN\",\"seatCount\":3,\"created\":true}");

    @DynamicPropertySource
    static void bookingUrl(DynamicPropertyRegistry registry) {
        registry.add("transport.booking.base-url", booking::url);
    }

    @AfterAll
    static void stop() {
        booking.close();
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderTripFixtures p;
    UUID trip;

    @BeforeEach
    void setUp() {
        booking.reset();
        booking.on("/internal/trips/", r -> OPENED);
        p = new ProviderTripFixtures(jdbc);
        trip = p.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
    }

    ResultActions open() throws Exception {
        return mvc.perform(post("/api/trips/{id}/opening", trip).header("Authorization", p.bearer));
    }

    ResultActions send(String path, UUID id, String json) throws Exception {
        return mvc.perform(put(path, id).header("Authorization", p.bearer).contentType(APPLICATION_JSON).content(json));
    }

    ResultActions dropMiddleStop() throws Exception {
        return send("/api/routes/{id}", p.catalog.routeId, """
                {"name":"R","stops":[{"stopId":"%s","offsetMin":0,"pickup":true,"dropoff":false},
                 {"stopId":"%s","offsetMin":180,"pickup":false,"dropoff":true}]}"""
                .formatted(p.catalog.stopA, p.catalog.stopC));
    }

    /** A layout whose only class has no fare on the trip. */
    UUID otherLayout() {
        UUID seatClass = UUID.randomUUID();
        UUID layout = UUID.randomUUID();
        jdbc.update("insert into seat_class (id, provider_id, name, created_at, updated_at) values (?, ?, 'Khác', now(), now())",
                seatClass, p.catalog.providerId);
        jdbc.update("insert into vehicle_layout (id, provider_id, name, created_at, updated_at) values (?, ?, 'Khác', now(), now())",
                layout, p.catalog.providerId);
        jdbc.update("insert into seat (id, layout_id, seat_code, deck, row_no, col_no, seat_class_id) values (?, ?, 'X1', 1, 1, 1, ?)",
                UUID.randomUUID(), layout, seatClass);
        return layout;
    }

    void expectReason(String reason) throws Exception {
        open().andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TRIP_NOT_OPENABLE"))
                .andExpect(jsonPath("$.reason").value(reason));
        assertThat(booking.requests()).isEmpty();
        assertThat(jdbc.queryForObject("select opening_started_at is null from trip where id = ?", Boolean.class, trip))
                .isTrue();
    }

    @Test
    void failedOpeningKeepsConfigurationFrozenUntilRetry() throws Exception {
        booking.on("/internal/trips/", r -> new StubBooking.Reply(503, "{}"));
        open().andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("BOOKING_UNAVAILABLE"));
        mvc.perform(get("/api/providers/me/trips/{id}", trip).header("Authorization", p.bearer))
                .andExpect(jsonPath("$.status").value("DRAFT")).andExpect(jsonPath("$.openingPending").value(true));

        send("/api/providers/me/trips/{id}", trip, p.tripJson("2026-12-20", "08:00"))
                .andExpect(jsonPath("$.code").value("TRIP_NOT_EDITABLE"));
        dropMiddleStop().andExpect(jsonPath("$.code").value("ROUTE_IN_USE"));
        send("/api/vehicles/{id}", p.catalog.vehicleId, "{\"plate\":\"29B-123.45\",\"vehicleTypeId\":\"%s\",\"layoutId\":\"%s\"}"
                .formatted(p.catalog.vehicleTypeId, otherLayout())).andExpect(jsonPath("$.code").value("VEHICLE_IN_USE"));
        send("/api/providers/me/seat-layouts/{id}/seat-classes", p.catalog.layoutId,
                "{\"assignments\":[{\"seatCode\":\"A01\",\"seatClassId\":\"%s\"}]}".formatted(p.catalog.classVip))
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_IN_USE"));

        booking.on("/internal/trips/", r -> OPENED);
        open().andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
        List<String> sent = booking.requestsTo("/internal/trips/" + trip).stream().map(StubBooking.Request::body).toList();
        assertThat(sent).hasSize(2);
        assertThat(sent.get(0)).isEqualTo(sent.get(1));
    }

    @Test
    void editDuringBookingCallIsRejected() throws Exception {
        CountDownLatch received = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        booking.on("/internal/trips/", r -> {
            received.countDown();
            try {
                release.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            return OPENED;
        });
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<Integer> opening = pool.submit(() -> open().andReturn().getResponse().getStatus());
            assertThat(received.await(5, TimeUnit.SECONDS)).isTrue();
            dropMiddleStop().andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("ROUTE_IN_USE"));
            release.countDown();
            assertThat(opening.get(10, TimeUnit.SECONDS)).isEqualTo(200);
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    @Test
    void draftWithoutFareForANewLayoutIsNotOpened() throws Exception {
        jdbc.update("update vehicle set layout_id = ? where id = ?", otherLayout(), p.catalog.vehicleId);
        expectReason("MISSING_FARE");
    }

    @Test
    void fareOfAClassTheVehicleNoLongerHasIsDropped() throws Exception {
        jdbc.update("update seat set seat_class_id = ? where layout_id = ?", p.catalog.classVip, p.catalog.layoutId);
        open().andExpect(status().isOk()).andExpect(jsonPath("$.fares.length()").value(1))
                .andExpect(jsonPath("$.fares[0].price").value(400_000)); // not the 250 000 of the vanished class
    }

    @Test
    void unconfirmedOpeningStopsLockingTheCatalogAfterDeparture() throws Exception {
        booking.down(true);
        open().andExpect(status().isServiceUnavailable());
        dropMiddleStop().andExpect(jsonPath("$.code").value("ROUTE_IN_USE"));
        jdbc.update("update trip set departure_time = ? where id = ?",
                java.sql.Timestamp.from(FixedClockConfig.NOW.minusSeconds(60)), trip);
        dropMiddleStop().andExpect(status().isOk());
    }

    /** booking-service may already hold the snapshot: retiring the route or vehicle must not strand the trip. */
    @Test
    void retrySucceedsAfterRouteOrVehicleIsRetired() throws Exception {
        booking.down(true);
        open().andExpect(status().isServiceUnavailable());
        send("/api/routes/{id}/status", p.catalog.routeId, "{\"status\":\"INACTIVE\"}").andExpect(status().isOk());
        send("/api/vehicles/{id}/status", p.catalog.vehicleId, "{\"status\":\"INACTIVE\"}").andExpect(status().isOk());
        booking.down(false);
        open().andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
    }

    @Test
    void retryIgnoresAConflictCreatedLater() throws Exception {
        booking.down(true);
        open().andExpect(status().isServiceUnavailable());
        // An earlier draft of the vehicle on another route, which then becomes long enough to overlap.
        UUID longRoute = UUID.randomUUID();
        jdbc.update("insert into route (id, provider_id, name, status, created_at, updated_at)"
                + " values (?, ?, 'Dài', 'ACTIVE', now(), now())", longRoute, p.catalog.providerId);
        jdbc.update("insert into route_stop (route_id, stop_id, stop_seq, offset_min, is_pickup, is_dropoff)"
                + " select ?, stop_id, stop_seq, offset_min, is_pickup, is_dropoff from route_stop where route_id = ?",
                longRoute, p.catalog.routeId);
        UUID pending = trip;
        UUID draft = p.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)).minus(Duration.ofHours(4)), "DRAFT");
        jdbc.update("update trip set route_id = ? where id = ?", longRoute, draft);
        jdbc.update("update route_stop set offset_min = 300 where route_id = ? and stop_seq = 3", longRoute);
        booking.down(false);

        trip = draft;
        open().andExpect(status().isConflict()).andExpect(jsonPath("$.reason").value("VEHICLE_CONFLICT"));
        trip = pending;
        open().andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
    }

    @Test
    void draftThatNowOverlapsIsNotOpened() throws Exception {
        p.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)).plus(Duration.ofHours(4)), "DRAFT");
        jdbc.update("update route_stop set offset_min = 300 where route_id = ? and stop_seq = 3", p.catalog.routeId);
        expectReason("VEHICLE_CONFLICT");
    }

    @Test
    void draftOnInactiveRouteOrVehicleIsNotOpened() throws Exception {
        jdbc.update("update vehicle set status = 'INACTIVE' where id = ?", p.catalog.vehicleId);
        expectReason("VEHICLE_INACTIVE");
        jdbc.update("update route set status = 'INACTIVE' where id = ?", p.catalog.routeId);
        expectReason("ROUTE_INACTIVE");
    }
}
