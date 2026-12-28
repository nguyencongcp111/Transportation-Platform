package com.transportation.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

/**
 * The seat map lives in booking-service but under transport's /api/trips/** path, so the order of routes
 * decides who answers. Booking and transport get separate stubs here; RoutingTest points every service at one.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class TripSeatRoutingTest {

    static final StubUpstream booking = new StubUpstream();
    static final StubUpstream transport = new StubUpstream();

    @DynamicPropertySource
    static void serviceUrls(DynamicPropertyRegistry registry) {
        registry.add("BOOKING_SERVICE_URL", booking::url);
        registry.add("TRANSPORT_SERVICE_URL", transport::url);
    }

    @AfterAll
    static void stopUpstreams() {
        booking.close();
        transport.close();
    }

    @Autowired
    WebTestClient client;

    @BeforeEach
    void resetUpstreams() {
        booking.reset();
        transport.reset();
    }

    @Test
    void seatMapGoesToBooking() {
        client.get().uri("/api/trips/1111/seats").exchange().expectStatus().isOk();
        assertThat(booking.lastPath()).isEqualTo("/api/trips/1111/seats");
        assertThat(transport.lastPath()).isNull();
    }

    @Test
    void tripDetailStaysOnTransport() {
        client.get().uri("/api/trips/1111").exchange().expectStatus().isOk();
        assertThat(transport.lastPath()).isEqualTo("/api/trips/1111");
        assertThat(booking.lastPath()).isNull();
    }

    @Test
    void searchStaysOnTransport() {
        client.get().uri("/api/trips/search").exchange().expectStatus().isOk();
        assertThat(transport.lastPath()).isEqualTo("/api/trips/search");
        assertThat(booking.lastPath()).isNull();
    }

    @Test
    void holdsGoToBooking() {
        client.post().uri("/api/holds").exchange().expectStatus().isOk();
        assertThat(booking.lastPath()).isEqualTo("/api/holds");
        client.delete().uri("/api/holds/1/seats?tripSeatId=2").exchange().expectStatus().isOk();
        assertThat(booking.lastPath()).isEqualTo("/api/holds/1/seats");
        assertThat(transport.lastPath()).isNull();
    }

    @Test
    void holdRequestsKeepTheAuthorizationHeader() {
        client.get().uri("/api/holds/current?tripId=1").header("Authorization", "Bearer x").exchange()
                .expectStatus().isOk();
        assertThat(booking.lastHeader("Authorization")).isEqualTo("Bearer x");
    }
}
