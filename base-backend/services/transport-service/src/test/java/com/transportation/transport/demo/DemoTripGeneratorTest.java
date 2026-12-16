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
