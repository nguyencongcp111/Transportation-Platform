package com.transportation.transport.trip;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.inventory.infra.BookingUnavailableException;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.StubBooking;
import com.transportation.transport.trip.domain.TripOpeningService;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class TripOpeningServiceTest {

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
    TripOpeningService opening;

    @Autowired
    JdbcTemplate jdbc;

    final JsonMapper json = JsonMapper.builder().build();
    CatalogFixtures catalog;

    @BeforeEach
    void setUp() {
        booking.reset();
        catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
    }

    String status(UUID tripId) {
        return jdbc.queryForObject("select status from trip where id = ?", String.class, tripId);
    }

    void bookingCreates() {
        booking.on("/internal/trips/", r -> new StubBooking.Reply(201,
                "{\"tripId\":\"x\",\"status\":\"OPEN\",\"seatCount\":3,\"created\":true}"));
    }

    @Test
    void opensDraftTripAndSendsFullConfiguration() throws Exception {
        bookingCreates();
        UUID tripId = catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");

        opening.open(tripId);

        assertThat(status(tripId)).isEqualTo("ON_SALE");
        StubBooking.Request sent = booking.requestsTo("/internal/trips/" + tripId + "/inventory").getFirst();
        assertThat(sent.method()).isEqualTo("PUT");
        assertThat(sent.headers()).containsEntry("x-internal-token", "test-internal-token");
        JsonNode body = json.readTree(sent.body());
        assertThat(body.get("providerId").asString()).isEqualTo(catalog.providerId.toString());
        assertThat(body.get("seats")).hasSize(3);
        assertThat(body.get("seats").valueStream().filter(s -> s.get("seatCode").asString().equals("B01")).findFirst()
                .orElseThrow().get("price").asLong()).isEqualTo(400_000);
        assertThat(body.get("routeStops")).hasSize(3);
        assertThat(body.get("routeStops").get(0).get("isPickup").asBoolean()).isTrue();
        assertThat(body.get("routeStops").get(2).get("isDropoff").asBoolean()).isTrue();
        assertThat(body.get("routeStops").get(1).get("name").asString()).startsWith("Bến xe Ninh Bình");
        assertThat(body.get("cancellationPolicy").get(0).get("refundPercent").asInt()).isEqualTo(90);
    }

    @Test
    void retryAfterBookingAlreadyInitializedSucceeds() {
        booking.on("/internal/trips/", r -> new StubBooking.Reply(200,
                "{\"tripId\":\"x\",\"status\":\"OPEN\",\"seatCount\":3,\"created\":false}"));
        UUID tripId = catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        opening.open(tripId);
        assertThat(status(tripId)).isEqualTo("ON_SALE");
    }

    @Test
    void missingFareForSeatClassIsRejected() {
        bookingCreates();
        UUID tripId = catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT", false);
        assertThatThrownBy(() -> opening.open(tripId))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("TRIP_NOT_OPENABLE"));
        assertThat(booking.requests()).isEmpty();
        assertThat(status(tripId)).isEqualTo("DRAFT");
    }

    @Test
    void unapprovedProviderIsRejected() {
        bookingCreates();
        CatalogFixtures pending = new CatalogFixtures(jdbc).create("PENDING", true);
        UUID tripId = pending.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        assertThatThrownBy(() -> opening.open(tripId))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("TRIP_NOT_OPENABLE"));
        assertThat(booking.requests()).isEmpty();
    }

    @Test
    void rejectedProviderCannotOpen() {
        bookingCreates();
        CatalogFixtures rejected = new CatalogFixtures(jdbc).create("REJECTED", true);
        UUID tripId = rejected.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        assertThatThrownBy(() -> opening.open(tripId))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("TRIP_NOT_OPENABLE"));
        assertThat(booking.requests()).isEmpty();
    }

    @Test
    void pastTripIsRejected() {
        bookingCreates();
        UUID tripId = catalog.trip(FixedClockConfig.NOW.minus(Duration.ofHours(1)), "DRAFT");
        assertThatThrownBy(() -> opening.open(tripId)).isInstanceOf(ApiException.class);
        assertThat(booking.requests()).isEmpty();
    }

    @Test
    void bookingDownKeepsTripDraft() {
        booking.down(true);
        UUID tripId = catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        assertThatThrownBy(() -> opening.open(tripId)).isInstanceOf(BookingUnavailableException.class);
        assertThat(status(tripId)).isEqualTo("DRAFT");
    }

    @Test
    void cancelledInventoryIsReported() {
        booking.on("/internal/trips/", r -> new StubBooking.Reply(409,
                "{\"status\":409,\"code\":\"TRIP_INVENTORY_CANCELLED\"}"));
        UUID tripId = catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        assertThatThrownBy(() -> opening.open(tripId))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.code()).isEqualTo("TRIP_INVENTORY_CANCELLED"));
        assertThat(status(tripId)).isEqualTo("DRAFT");
    }
}
