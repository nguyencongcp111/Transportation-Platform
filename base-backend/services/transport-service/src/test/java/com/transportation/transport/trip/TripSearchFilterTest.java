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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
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

/**
 * Two providers on the same stops. The coach leaves at 08:00 (180 min, from 250 000); the limousine leaves at
 * 14:00 (120 min, from 300 000).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
@Transactional
class TripSearchFilterTest {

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

    CatalogFixtures coach;
    CatalogFixtures limousine;
    UUID coachTrip;
    UUID limousineTrip;
    UUID soldOut;

    @BeforeEach
    void setUp() {
        booking.reset();
        coach = new CatalogFixtures(jdbc).create("APPROVED", true);
        limousine = CatalogFixtures.sharingStops(jdbc, coach, "LIMOUSINE");
        jdbc.update("update route_stop set offset_min = 120 where route_id = ? and stop_seq = 3", limousine.routeId);
        coachTrip = coach.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
        limousineTrip = limousine.trip(Instant.parse("2026-12-17T07:00:00Z"), "ON_SALE");
        jdbc.update("update trip_fare set price = 300000 where trip_id = ? and price = 250000", limousineTrip);
        soldOut = null;
        booking.on("/internal/inventory/availability/batch", r -> new StubBooking.Reply(200, "{\"items\":["
                + JSON.readTree(r.body()).get("tripIds").valueStream().map(n -> n.asString())
                .map(id -> "{\"tripId\":\"%s\",\"inventoryStatus\":\"OPEN\",\"availableSeats\":%d}"
                        .formatted(id, id.equals(String.valueOf(soldOut)) ? 0 : 10))
                .collect(Collectors.joining(",")) + "]}"));
    }

    ResultActions search(String extra) throws Exception {
        return mvc.perform(get("/api/trips/search?originStopId=" + coach.stopA + "&destinationStopId=" + coach.stopC
                + "&date=2026-12-17&passengers=2" + extra));
    }

    List<String> tripIds(String extra) throws Exception {
        String body = search(extra).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JSON.readTree(body).get("content").valueStream().map(t -> t.get("tripId").asString()).toList();
    }

    @Test
    void filtersByProviderKeepsAllProvidersInFacets() throws Exception {
        search("&providerId=" + coach.providerId)
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tripId").value(coachTrip.toString()))
                .andExpect(jsonPath("$.facets.totalTrips").value(2))
                .andExpect(jsonPath("$.facets.providers.length()").value(2))
                .andExpect(jsonPath("$.facets.providers[0].tripCount").value(1))
                .andExpect(jsonPath("$.facets.priceMin").value(250_000))
                .andExpect(jsonPath("$.facets.priceMax").value(400_000));
        assertThat(tripIds("&providerId=" + coach.providerId + "&providerId=" + limousine.providerId)).hasSize(2);
    }

    @Test
    void filtersByCategoryTimeAndPrice() throws Exception {
        assertThat(tripIds("&category=LIMOUSINE")).containsExactly(limousineTrip.toString());
        assertThat(tripIds("&departureFrom=06:00&departureTo=12:00")).containsExactly(coachTrip.toString());
        assertThat(tripIds("&departureFrom=14:00")).containsExactly(limousineTrip.toString());
        assertThat(tripIds("&priceMax=299999")).containsExactly(coachTrip.toString());
        assertThat(tripIds("&priceMin=260000&priceMax=300000")).containsExactly(limousineTrip.toString());
        assertThat(tripIds("&category=LIMOUSINE&departureTo=12:00")).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"DEPARTURE_ASC,true", "DEPARTURE_DESC,false", "PRICE_ASC,true", "PRICE_DESC,false",
            "DURATION_ASC,false"})
    void sortsByEachKey(String sort, boolean coachFirst) throws Exception {
        String c = coachTrip.toString();
        String l = limousineTrip.toString();
        assertThat(tripIds("&sort=" + sort)).isEqualTo(coachFirst ? List.of(c, l) : List.of(l, c));
    }

    @Test
    void sortsAndBreaksTiesByDepartureThenId() throws Exception {
        for (int i = 1; i < 25; i++) {
            coach.trip(Instant.parse("2026-12-17T01:00:00Z").plusSeconds(60L * i), "ON_SALE");
        }
        String query = "&providerId=" + coach.providerId + "&sort=PRICE_ASC&size=20";
        List<String> all = new ArrayList<>(tripIds(query));
        all.addAll(tripIds(query + "&page=1"));
        List<String> byDeparture = jdbc.queryForList(
                "select id::text from trip where provider_id = ? order by departure_time", String.class, coach.providerId);
        assertThat(all).isEqualTo(byDeparture).hasSize(25);
    }

    @Test
    void returnsSeatClassesWithAmenities() throws Exception {
        search("&providerId=" + coach.providerId)
                .andExpect(jsonPath("$.content[0].seatClasses.length()").value(2))
                .andExpect(jsonPath("$.content[0].seatClasses[0].name").value("Giường nằm"))
                .andExpect(jsonPath("$.content[0].seatClasses[0].price").value(250_000))
                .andExpect(jsonPath("$.content[0].seatClasses[0].amenities").value("Wifi, nước uống"))
                .andExpect(jsonPath("$.content[0].vehicleTypeName").value("Giường nằm 34 chỗ"))
                .andExpect(jsonPath("$.content[0].vehicleCategory").value("COACH"));
    }

    @Test
    void facetsRespectPassengersButNotFilters() throws Exception {
        soldOut = limousineTrip;
        search("&category=LIMOUSINE")
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.facets.totalTrips").value(1))
                .andExpect(jsonPath("$.facets.providers.length()").value(1));
    }

    @Test
    void noTripsMeansEmptyFacets() throws Exception {
        jdbc.update("update trip set status = 'SALE_CLOSED' where id in (?, ?)", coachTrip, limousineTrip);
        search("").andExpect(jsonPath("$.facets.totalTrips").value(0))
                .andExpect(jsonPath("$.facets.providers.length()").value(0))
                .andExpect(jsonPath("$.facets.priceMin").isEmpty());
    }

    @Test
    void filtersStillWorkWhenBookingIsDown() throws Exception {
        booking.down(true);
        search("&providerId=" + coach.providerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].availabilityKnown").value(false));
    }

    @ParameterizedTest
    @ValueSource(strings = {"&priceMin=2&priceMax=1", "&priceMin=-1", "&priceMax=-1",
            "&departureFrom=12:00&departureTo=12:00"})
    void invalidFiltersAreRejected(String extra) throws Exception {
        search(extra).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"&sort=FOO", "&category=PLANE", "&departureFrom=25:00", "&providerId=x"})
    void unreadableFiltersAreClientErrors(String extra) throws Exception {
        search(extra).andExpect(status().is4xxClientError());
    }
}
