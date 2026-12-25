package com.transportation.transport.trip;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.StubBooking;
import java.time.Instant;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
@Transactional
class TripSearchTest {

    static final StubBooking booking = new StubBooking();
    static final JsonMapper JSON = JsonMapper.builder().build();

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
        seatsPerTrip(10);
        catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
    }

    /** Booking answers availability for every requested trip with the same seat count. */
    void seatsPerTrip(int seats) {
        booking.on("/internal/inventory/availability/batch", r -> {
            var ids = JSON.readTree(r.body()).get("tripIds").valueStream().map(n -> n.asString()).toList();
            String items = ids.stream()
                    .map(id -> "{\"tripId\":\"%s\",\"inventoryStatus\":\"OPEN\",\"availableSeats\":%d}".formatted(id, seats))
                    .collect(Collectors.joining(","));
            return new StubBooking.Reply(200, "{\"items\":[" + items + "]}");
        });
    }

    ResultActions search(UUID origin, UUID destination, String date, int passengers, String extra) throws Exception {
        return mvc.perform(get("/api/trips/search?originStopId={o}&destinationStopId={d}&date={date}&passengers={p}" + extra,
                origin, destination, date, passengers));
    }

    @Test
    void findsTripsBetweenStopsOnDate() throws Exception {
        UUID tripId = catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(tripId.toString()))
                .andExpect(jsonPath("$.content[0].providerName").isNotEmpty())
                .andExpect(jsonPath("$.content[0].departureTime").value("2026-12-17T01:00:00Z"))
                .andExpect(jsonPath("$.content[0].arrivalTime").value("2026-12-17T04:00:00Z"))
                .andExpect(jsonPath("$.content[0].durationMinutes").value(180))
                .andExpect(jsonPath("$.content[0].priceFrom").value(250000))
                .andExpect(jsonPath("$.content[0].availableSeats").value(10))
                .andExpect(jsonPath("$.content[0].availabilityKnown").value(true))
                .andExpect(jsonPath("$.content[0].origin.stopId").value(catalog.stopA.toString()));
        search(catalog.stopB, catalog.stopC, "2026-12-17", 1, "")
                .andExpect(jsonPath("$.content[0].departureTime").value("2026-12-17T02:30:00Z"))
                .andExpect(jsonPath("$.content[0].durationMinutes").value(90));
    }

    @Test
    void usesVietnamDateBoundaries() throws Exception {
        UUID late = catalog.trip(Instant.parse("2026-12-17T16:30:00Z"), "ON_SALE");     // 23:30 on the 17th in Vietnam
        UUID midnight = catalog.trip(Instant.parse("2026-12-17T17:10:00Z"), "ON_SALE"); // 00:10 on the 18th in Vietnam
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "")
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(late.toString()));
        search(catalog.stopA, catalog.stopC, "2026-12-18", 1, "")
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(midnight.toString()));
    }

    @Test
    void reverseDirectionNotReturned() throws Exception {
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        search(catalog.stopC, catalog.stopA, "2026-12-17", 1, "").andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void filtersByPassengerCount() throws Exception {
        seatsPerTrip(2);
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        search(catalog.stopA, catalog.stopC, "2026-12-17", 3, "").andExpect(jsonPath("$.totalElements").value(0));
        search(catalog.stopA, catalog.stopC, "2026-12-17", 2, "").andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void bookingDownReturnsUnknownAvailability() throws Exception {
        booking.down(true);
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        search(catalog.stopA, catalog.stopC, "2026-12-17", 5, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].availabilityKnown").value(false))
                .andExpect(jsonPath("$.content[0].availableSeats").doesNotExist());
    }

    /** Any failed read from booking (wrong token, rejected request, unreadable body) still lists the trips. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "401|{\"code\":\"UNAUTHORIZED\"}",
            "422|{\"code\":\"VALIDATION_ERROR\"}",
            "200|not json"})
    void bookingErrorReplyReturnsUnknownAvailability(int status, String body) throws Exception {
        booking.on("/internal/inventory/availability/batch", r -> new StubBooking.Reply(status, body));
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        search(catalog.stopA, catalog.stopC, "2026-12-17", 5, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].availabilityKnown").value(false));
    }

    @Test
    void excludesNonOnSaleAndDepartedTrips() throws Exception {
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "DRAFT");
        catalog.trip(Instant.parse("2026-12-17T02:00:00Z"), "CANCELLING");
        catalog.trip(Instant.parse("2026-12-16T02:00:00Z"), "ON_SALE"); // 09:00 today, already departed at 10:00
        UUID later = catalog.trip(Instant.parse("2026-12-16T05:00:00Z"), "ON_SALE");
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "").andExpect(jsonPath("$.totalElements").value(0));
        search(catalog.stopA, catalog.stopC, "2026-12-16", 1, "")
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(later.toString()));
    }

    @Test
    void validatesQuery() throws Exception {
        search(catalog.stopA, catalog.stopA, "2026-12-17", 1, "").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        search(catalog.stopA, catalog.stopC, "2026-12-17", 6, "").andExpect(status().isUnprocessableContent());
        search(catalog.stopA, catalog.stopC, "2026-12-15", 1, "").andExpect(status().isUnprocessableContent());
        mvc.perform(get("/api/trips/search?originStopId=x&destinationStopId=y&date=z")).andExpect(status().is4xxClientError());
    }

    @Test
    void paginatesAfterFiltering() throws Exception {
        for (int i = 0; i < 25; i++) {
            catalog.trip(Instant.parse("2026-12-17T01:00:00Z").plusSeconds(60L * i), "ON_SALE");
        }
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "&size=20")
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.totalElements").value(25))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.first").value(true));
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "&size=20&page=1")
                .andExpect(jsonPath("$.content.length()").value(5))
                .andExpect(jsonPath("$.last").value(true));
    }

    @Test
    void batchesAvailabilityCalls() throws Exception {
        for (int i = 0; i < 250; i++) {
            catalog.trip(Instant.parse("2026-12-17T01:00:00Z").plusSeconds(60L * i), "ON_SALE");
        }
        search(catalog.stopA, catalog.stopC, "2026-12-17", 1, "&size=100").andExpect(jsonPath("$.totalElements").value(250));
        assertThat(booking.requestsTo("/internal/inventory/availability/batch")).hasSize(2);
    }

    @Test
    void forwardsRequestIdAndInternalTokenToBooking() throws Exception {
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        mvc.perform(get("/api/trips/search?originStopId={o}&destinationStopId={d}&date=2026-12-17",
                        catalog.stopA, catalog.stopC).header("X-Request-Id", "trace-search-1"))
                .andExpect(status().isOk());
        var calls = booking.requestsTo("/internal/inventory/availability/batch");
        assertThat(calls).hasSize(1);
        assertThat(calls.getFirst().headers())
                .containsEntry("x-request-id", "trace-search-1")
                .containsKey("x-internal-token");
    }

    @ParameterizedTest
    @CsvSource({"+300000-01-01", "+999999999-12-31"})
    void dateOutsideTheCalendarIsRejected(String date) throws Exception {
        searchOn(date).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("date"));
    }

    @Test
    void lastCalendarDayFindsNothing() throws Exception {
        searchOn("9999-12-31").andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
    }

    ResultActions searchOn(String date) throws Exception {
        return mvc.perform(get("/api/trips/search").param("originStopId", catalog.stopA.toString())
                .param("destinationStopId", catalog.stopC.toString()).param("date", date));
    }
}
