package com.transportation.transport.trip;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.StubBooking;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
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

/** Task 18: a provider opens, closes and reopens the sale of a trip (plan T9-T11). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class TripSaleTest {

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

    ProviderTripFixtures p;
    UUID trip;

    @BeforeEach
    void setUp() {
        booking.reset();
        booking.on("/internal/trips/", r -> new StubBooking.Reply(200,
                "{\"tripId\":\"x\",\"status\":\"OPEN\",\"seatCount\":3,\"created\":true}"));
        booking.on("/internal/inventory/", r -> {
            String id = r.body().replaceAll("(?s).*\\[\"([0-9a-f-]{36})\".*", "$1");
            return new StubBooking.Reply(200, "{\"items\":[{\"tripId\":\"" + id
                    + "\",\"inventoryStatus\":\"OPEN\",\"availableSeats\":3}]}");
        });
        p = new ProviderTripFixtures(jdbc);
        trip = p.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
    }

    ResultActions open(String bearer) throws Exception {
        return mvc.perform(post("/api/trips/{id}/opening", trip).header("Authorization", bearer));
    }

    ResultActions saleState(String bearer, String state) throws Exception {
        return mvc.perform(post("/api/trips/{id}/sale-state", trip).header("Authorization", bearer)
                .contentType(APPLICATION_JSON).content("{\"status\":\"" + state + "\"}"));
    }

    void expectSearchResults(int count) throws Exception {
        mvc.perform(get("/api/trips/search").param("originStopId", p.catalog.stopA.toString())
                        .param("destinationStopId", p.catalog.stopC.toString()).param("date", "2026-12-18"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(count));
    }

    String stored() {
        return jdbc.queryForObject("select status from trip where id = ?", String.class, trip);
    }

    List<StubBooking.Request> patches() {
        return booking.requestsTo("/internal/trips/" + trip + "/inventory/sale-state");
    }

    @Test
    void openedTripIsImmediatelySearchable() throws Exception {
        expectSearchResults(0);
        open(p.bearer).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ON_SALE"))
                .andExpect(jsonPath("$.editable").value(false));
        expectSearchResults(1);
        String sent = booking.requestsTo("/internal/trips/" + trip + "/inventory").getFirst().body();
        assertThat(sent).contains("\"price\":250000", "\"price\":400000", "\"seatCode\":\"A01\"", "\"seatCode\":\"B01\"");
    }

    @Test
    void openingTwiceSucceeds() throws Exception {
        open(p.bearer).andExpect(status().isOk());
        open(p.bearer).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
    }

    @Test
    void closeAndReopenSale() throws Exception {
        open(p.bearer);
        saleState(p.bearer, "SALE_CLOSED").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SALE_CLOSED"));
        expectSearchResults(0);
        assertThat(patches().getFirst().method()).isEqualTo("PATCH");
        assertThat(patches().getFirst().body()).contains(p.catalog.providerId.toString(), "SALE_CLOSED");
        saleState(p.bearer, "OPEN").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
        expectSearchResults(1);
    }

    @Test
    void saleStateIsUnchangedWhenBookingIsDown() throws Exception {
        open(p.bearer);
        booking.down(true);
        saleState(p.bearer, "SALE_CLOSED").andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("BOOKING_UNAVAILABLE"));
        assertThat(stored()).isEqualTo("ON_SALE");
    }

    /** A wrong internal token or a contract mismatch is our fault, not the provider's: retry later, never a 500. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"401|{}", "404|{}", "422|{}", "200|not json"})
    void rejectedOrUnreadableBookingRepliesAre503(int replyStatus, String replyBody) throws Exception {
        booking.on("/internal/trips/", r -> new StubBooking.Reply(replyStatus, replyBody));
        open(p.bearer).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("BOOKING_UNAVAILABLE"));
        assertThat(stored()).isEqualTo("DRAFT");
        if (replyStatus != 200) {
            // The body of a successful sale-state reply is not read.
            trip = p.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(3)), "ON_SALE");
            saleState(p.bearer, "SALE_CLOSED").andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.code").value("BOOKING_UNAVAILABLE"));
            assertThat(stored()).isEqualTo("ON_SALE");
        }
    }

    @Test
    void saleStateHealsAMismatch() throws Exception {
        open(p.bearer);
        saleState(p.bearer, "OPEN").andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ON_SALE"));
        assertThat(patches()).hasSize(1);
    }

    @Test
    void draftHasNoSaleState() throws Exception {
        saleState(p.bearer, "SALE_CLOSED").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_SALE_STATE_NOT_CHANGEABLE"));
        assertThat(patches()).isEmpty();
    }

    @Test
    void departedTripCannotReopen() throws Exception {
        trip = p.catalog.trip(FixedClockConfig.NOW.minus(Duration.ofHours(1)), "SALE_CLOSED");
        saleState(p.bearer, "OPEN").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_SALE_STATE_NOT_CHANGEABLE"));
        assertThat(patches()).isEmpty();
    }

    @Test
    void otherProviderGets404() throws Exception {
        ProviderTripFixtures other = new ProviderTripFixtures(jdbc);
        open(other.bearer).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TRIP_NOT_FOUND"));
        saleState(other.bearer, "SALE_CLOSED").andExpect(status().isNotFound());
        assertThat(booking.requests()).isEmpty();
        assertThat(stored()).isEqualTo("DRAFT");
    }

    @Test
    void onlyProvidersMayOpen() throws Exception {
        mvc.perform(post("/api/trips/{id}/opening", trip)).andExpect(status().isUnauthorized());
        open(TestTokens.bearer(UUID.randomUUID(), "customer")).andExpect(status().isForbidden());
    }
}
