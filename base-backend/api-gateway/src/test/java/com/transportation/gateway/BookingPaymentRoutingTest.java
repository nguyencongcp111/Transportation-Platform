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

/** Bookings, their payments and the gateway's callbacks go to booking; the bank page talks to the simulator. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class BookingPaymentRoutingTest {

    static final StubUpstream booking = new StubUpstream();
    static final StubUpstream simulator = new StubUpstream();

    @DynamicPropertySource
    static void serviceUrls(DynamicPropertyRegistry registry) {
        registry.add("BOOKING_SERVICE_URL", booking::url);
        registry.add("PAYMENT_SIMULATOR_URL", simulator::url);
    }

    @AfterAll
    static void stopUpstreams() {
        booking.close();
        simulator.close();
    }

    @Autowired
    WebTestClient client;

    @BeforeEach
    void resetUpstreams() {
        booking.reset();
        simulator.reset();
    }

    @Test
    void bookingsAndCallbacksGoToBooking() {
        for (String path : new String[] {"/api/bookings", "/api/bookings/1/payments",
                "/api/payment-callbacks/simulator"}) {
            client.post().uri(path).exchange().expectStatus().isOk();
            assertThat(booking.lastPath()).isEqualTo(path);
        }
        client.get().uri("/api/bookings/1").exchange().expectStatus().isOk();
        assertThat(booking.lastPath()).isEqualTo("/api/bookings/1");
        assertThat(simulator.lastPath()).isNull();
    }

    @Test
    void theBankPageApiGoesToTheSimulator() {
        client.get().uri("/api/simulator/payments/abc").exchange().expectStatus().isOk();
        assertThat(simulator.lastPath()).isEqualTo("/api/simulator/payments/abc");
        client.get().uri("/api/health/simulator").exchange().expectStatus().isOk();
        assertThat(simulator.lastPath()).isEqualTo("/actuator/health");
        assertThat(booking.lastPath()).isNull();
    }

    @Test
    void theMerchantApiIsNotRouted() {
        client.post().uri("/simulator/payments").exchange().expectStatus().isNotFound()
                .expectBody().jsonPath("$.code").isEqualTo("ROUTE_NOT_FOUND");
        assertThat(simulator.lastPath()).isNull();
    }

    @Test
    void keepsTheHeadersPaymentsRelyOn() {
        client.post().uri("/api/payment-callbacks/simulator").header("Idempotency-Key", "k")
                .header("X-Simulator-Signature", "s").header("X-Simulator-Timestamp", "1").exchange()
                .expectStatus().isOk();
        assertThat(booking.lastHeader("Idempotency-Key")).isEqualTo("k");
        assertThat(booking.lastHeader("X-Simulator-Signature")).isEqualTo("s");
        assertThat(booking.lastHeader("X-Simulator-Timestamp")).isEqualTo("1");
    }
}
