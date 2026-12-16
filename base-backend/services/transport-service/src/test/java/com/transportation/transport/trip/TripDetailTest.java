package com.transportation.transport.trip;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.StubBooking;
import java.time.Instant;
import java.util.UUID;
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
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
@Transactional
class TripDetailTest {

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
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    CatalogFixtures catalog;

    @BeforeEach
    void setUp() {
        booking.reset();
        catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
    }

    @Test
    void returnsPickupAndDropoffPointsWithTimes() throws Exception {
        booking.on("/internal/inventory/availability/batch", r -> new StubBooking.Reply(200,
                "{\"items\":[{\"tripId\":\"%s\",\"inventoryStatus\":\"OPEN\",\"availableSeats\":3}]}"
                        .formatted(r.body().replaceAll(".*\"([0-9a-f-]{36})\".*", "$1"))));
        UUID tripId = catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        mvc.perform(get("/api/trips/{id}?originStopId={o}&destinationStopId={d}", tripId, catalog.stopA, catalog.stopC))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tripId").value(tripId.toString()))
                .andExpect(jsonPath("$.vehicleTypeName").value("Giường nằm 34 chỗ"))
                .andExpect(jsonPath("$.departureTime").value("2026-12-17T01:00:00Z"))
                .andExpect(jsonPath("$.arrivalTime").value("2026-12-17T04:00:00Z"))
                .andExpect(jsonPath("$.durationMinutes").value(180))
                .andExpect(jsonPath("$.seatClasses.length()").value(2))
                .andExpect(jsonPath("$.seatClasses[0].name").value("Giường nằm"))
                .andExpect(jsonPath("$.seatClasses[0].price").value(250000))
                .andExpect(jsonPath("$.seatClasses[1].amenities").value("Wifi, chăn"))
                .andExpect(jsonPath("$.pickupPoints.length()").value(2))
                .andExpect(jsonPath("$.pickupPoints[1].time").value("2026-12-17T02:30:00Z"))
                .andExpect(jsonPath("$.dropoffPoints.length()").value(2))
                .andExpect(jsonPath("$.dropoffPoints[1].stopId").value(catalog.stopC.toString()))
                .andExpect(jsonPath("$.availableSeats").value(3))
                .andExpect(jsonPath("$.availabilityKnown").value(true));
    }

    @Test
    void unknownPairReturns404() throws Exception {
        UUID tripId = catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        mvc.perform(get("/api/trips/{id}?originStopId={o}&destinationStopId={d}", tripId, catalog.stopC, catalog.stopA))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_FOUND"));
    }

    @Test
    void draftTripReturns404() throws Exception {
        UUID tripId = catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "DRAFT");
        mvc.perform(get("/api/trips/{id}?originStopId={o}&destinationStopId={d}", tripId, catalog.stopA, catalog.stopC))
                .andExpect(status().isNotFound());
    }

    @Test
    void bookingDownStillShowsDetail() throws Exception {
        booking.down(true);
        UUID tripId = catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        mvc.perform(get("/api/trips/{id}?originStopId={o}&destinationStopId={d}", tripId, catalog.stopA, catalog.stopC))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availabilityKnown").value(false));
    }
}
