package com.transportation.transport.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.common.text.TextNormalizer;
import com.transportation.transport.support.StubBooking;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest(properties = {"transport.demo.enabled=true", "transport.demo.initial-delay=1h"})
@ActiveProfiles({"test", "local-seed"})
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD) // fresh database per test
class DemoTripGeneratorTest {

    /** Fixed clock 2026-12-16T03:00Z = 10:00 in Vietnam. 10 departures a day; 5 of today's are not after 10:00. */
    static final int EXPECTED_TRIPS = 10 * 14 - 5;

    static final StubBooking booking = new StubBooking();

    @DynamicPropertySource
    static void bookingUrl(DynamicPropertyRegistry registry) {
        registry.add("transport.booking.base-url", booking::url);
    }

    @AfterAll
    static void stop() {
        booking.close();
    }

    @Autowired
    DemoTripGenerator generator;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void setUp() {
        booking.reset();
        booking.on("/internal/trips/", r -> new StubBooking.Reply(201,
                "{\"tripId\":\"x\",\"status\":\"OPEN\",\"seatCount\":9,\"created\":true}"));
    }

    int trips(String status) {
        return jdbc.queryForObject("select count(*) from trip where status = ?", Integer.class, status);
    }

    @Test
    void generatesFourteenDaysOfTrips() {
        generator.runOnce();
        assertThat(jdbc.queryForObject("select count(*) from trip", Integer.class)).isEqualTo(EXPECTED_TRIPS);
        assertThat(jdbc.queryForObject("select count(*) from trip where departure_time <= ?", Integer.class,
                java.sql.Timestamp.from(FixedClockConfig.NOW))).isZero();
        assertThat(jdbc.queryForObject("select count(*) from trip t where not exists"
                + " (select 1 from trip_fare f where f.trip_id = t.id)", Integer.class)).isZero();
    }

    @Test
    void isIdempotent() {
        generator.runOnce();
        generator.runOnce();
        assertThat(jdbc.queryForObject("select count(*) from trip", Integer.class)).isEqualTo(EXPECTED_TRIPS);
    }

    @Test
    void opensDraftTripsWhenBookingAvailable() {
        generator.runOnce();
        assertThat(trips("ON_SALE")).isEqualTo(EXPECTED_TRIPS);
        assertThat(booking.requestsTo("/internal/trips/")).hasSize(EXPECTED_TRIPS);
    }

    @Test
    void keepsDraftWhenBookingDownAndRetriesLater() {
        booking.down(true);
        generator.runOnce();
        assertThat(trips("DRAFT")).isEqualTo(EXPECTED_TRIPS);
        booking.down(false);
        generator.runOnce();
        assertThat(trips("ON_SALE")).isEqualTo(EXPECTED_TRIPS);
    }

    @Test
    void leavesProvidersOwnDraftsAlone() {
        java.util.UUID own = java.util.UUID.randomUUID();
        jdbc.update("""
                insert into trip (id, provider_id, route_id, vehicle_id, departure_time, status, created_at, updated_at)
                select ?, provider_id, id, '00000000-0000-0000-0000-000000008001', '2026-12-18T04:07:00Z', 'DRAFT', now(), now()
                from route where id = '00000000-0000-0000-0000-00000000c001'""", own);
        jdbc.update("insert into trip_fare (trip_id, seat_class_id, price)"
                + " select ?, id, 200000 from seat_class where provider_id = '00000000-0000-0000-0000-00000000d001'", own);
        generator.runOnce();
        assertThat(jdbc.queryForObject("select status from trip where id = ?", String.class, own)).isEqualTo("DRAFT");
        assertThat(trips("ON_SALE")).isGreaterThan(0);
    }

    @Test
    void skipsInactiveRoutesAndVehicles() {
        jdbc.update("update route set status = 'INACTIVE' where id = '00000000-0000-0000-0000-00000000c001'");
        jdbc.update("update vehicle set status = 'INACTIVE' where id = '00000000-0000-0000-0000-000000008003'");
        generator.runOnce();
        assertThat(jdbc.queryForObject("select count(*) from trip where route_id = '00000000-0000-0000-0000-00000000c001'"
                + " or vehicle_id = '00000000-0000-0000-0000-000000008003'", Integer.class)).isZero();
        assertThat(trips("ON_SALE")).isGreaterThan(0);
    }

    @Test
    void seededStopsAreNormalized() {
        List<Map<String, Object>> stops = jdbc.queryForList("select name, name_normalized from stop");
        assertThat(stops).hasSizeGreaterThanOrEqualTo(8);
        stops.forEach(s -> assertThat(s.get("name_normalized"))
                .as("normalized name of %s", s.get("name"))
                .isEqualTo(TextNormalizer.normalize((String) s.get("name"))));
    }

    @Test
    void seedsProviderStaffForDemoProviderAccount() {
        assertThat(jdbc.queryForObject("select position from provider_staff where user_id = ?", String.class,
                java.util.UUID.fromString("00000000-0000-0000-0000-00000000a002"))).isEqualTo("MANAGER");
    }
}
