package com.transportation.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class RoutingTest {

    static final Pattern UUID_RE = Pattern.compile(
            "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");

    static final StubUpstream upstream = new StubUpstream();

    @DynamicPropertySource
    static void identityUrl(DynamicPropertyRegistry registry) {
        registry.add("IDENTITY_SERVICE_URL", upstream::url);
        registry.add("TRANSPORT_SERVICE_URL", upstream::url);
        registry.add("BOOKING_SERVICE_URL", upstream::url);
        registry.add("RIDE_SERVICE_URL", upstream::url);
    }

    @AfterAll
    static void stopUpstream() {
        upstream.close();
    }

    @Autowired
    WebTestClient client;

    @BeforeEach
    void resetUpstream() {
        upstream.reset();
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/auth/ping", "/api/users/ping"})
    void forwardsIdentityResourcesUnchanged(String path) {
        upstream.respond(200, "{\"ok\":true}");
        client.get().uri(path).exchange().expectStatus().isOk()
                .expectBody().jsonPath("$.ok").isEqualTo(true);
        assertThat(upstream.lastPath()).isEqualTo(path);
    }

    @Test
    void servicePrefixedPathIsNotRouted() {
        client.get().uri("/api/identity/users").exchange().expectStatus().isNotFound();
        assertThat(upstream.lastPath()).isNull();
    }

    @Test
    void rewritesIdentityHealthToActuator() {
        upstream.respond(200, "{\"status\":\"UP\"}");
        client.get().uri("/api/health/identity").exchange().expectStatus().isOk();
        assertThat(upstream.lastPath()).isEqualTo("/actuator/health");
    }

    @Test
    void propagatesValidRequestId() {
        client.get().uri("/api/users/ping").header("X-Request-Id", "abc-123").exchange()
                .expectHeader().valueEquals("X-Request-Id", "abc-123");
        assertThat(upstream.lastHeader("X-Request-Id")).isEqualTo("abc-123");
    }

    @Test
    void generatesRequestIdWhenMissingAndSendsSameIdUpstream() {
        String id = client.get().uri("/api/users/ping").exchange()
                .returnResult(String.class).getResponseHeaders().getFirst("X-Request-Id");
        assertThat(id).matches(UUID_RE);
        assertThat(upstream.lastHeader("X-Request-Id")).isEqualTo(id);
    }

    @ParameterizedTest
    @ValueSource(strings = {"bad value", "<script>"})
    void replacesInvalidRequestId(String bad) {
        client.get().uri("/api/users/ping").header("X-Request-Id", bad).exchange()
                .expectHeader().value("X-Request-Id", v -> assertThat(v).matches(UUID_RE));
        assertThat(upstream.lastHeader("X-Request-Id")).matches(UUID_RE);
    }

    @Test
    void replacesOverlongRequestId() {
        client.get().uri("/api/users/ping").header("X-Request-Id", "a".repeat(1_000)).exchange()
                .expectHeader().value("X-Request-Id", v -> assertThat(v).matches(UUID_RE));
        assertThat(upstream.lastHeader("X-Request-Id")).matches(UUID_RE);
    }

    @Test
    void oversizedHeaderIsRejectedBeforeReachingUpstream() {
        // Beyond the HTTP server's header size limit (8 KB): rejected by Netty, never forwarded or echoed.
        client.get().uri("/api/users/ping").header("X-Request-Id", "a".repeat(10_000)).exchange()
                .expectStatus().isEqualTo(431)
                .expectHeader().doesNotExist("X-Request-Id");
        assertThat(upstream.lastPath()).isNull();
    }

    @Test
    void upstreamErrorsPassThroughUnchanged() {
        upstream.respond(422, "{\"code\":\"VALIDATION_ERROR\"}", "application/problem+json");
        client.get().uri("/api/users/ping").exchange()
                .expectStatus().isEqualTo(422)
                .expectBody().jsonPath("$.code").isEqualTo("VALIDATION_ERROR");
    }

    @Test
    void forwardsCookieAndSetCookie() {
        upstream.respondWithHeader("Set-Cookie", "tp_refresh=x; Path=/api/auth; HttpOnly; SameSite=Strict");
        client.post().uri("/api/auth/refresh").header("Cookie", "tp_refresh=y").exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("Set-Cookie", "tp_refresh=x; Path=/api/auth; HttpOnly; SameSite=Strict");
        assertThat(upstream.lastPath()).isEqualTo("/api/auth/refresh");
        assertThat(upstream.lastHeader("Cookie")).isEqualTo("tp_refresh=y");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/trips/search", "/api/stops/suggestions", "/api/providers/x", "/api/routes/x",
            "/api/vehicles/x"})
    void forwardsTransportResourcesUnchanged(String path) {
        client.get().uri(path).exchange().expectStatus().isOk();
        assertThat(upstream.lastPath()).isEqualTo(path);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/health/transport", "/api/health/booking"})
    void rewritesTransportAndBookingHealth(String path) {
        upstream.respond(200, "{\"status\":\"UP\"}");
        client.get().uri(path).exchange().expectStatus().isOk();
        assertThat(upstream.lastPath()).isEqualTo("/actuator/health");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/drivers/me", "/api/drivers/x/approve", "/api/taxi/vehicle-types"})
    void forwardsRideResourcesUnchanged(String path) {
        client.get().uri(path).exchange().expectStatus().isOk();
        assertThat(upstream.lastPath()).isEqualTo(path);
    }

    @Test
    void rewritesRideHealth() {
        upstream.respond(200, "{\"status\":\"UP\"}");
        client.get().uri("/api/health/ride").exchange().expectStatus().isOk();
        assertThat(upstream.lastPath()).isEqualTo("/actuator/health");
    }

    @Test
    void internalPathsAreNotRouted() {
        client.post().uri("/internal/inventory/availability/batch").exchange()
                .expectStatus().isNotFound()
                .expectBody().jsonPath("$.code").isEqualTo("ROUTE_NOT_FOUND");
        assertThat(upstream.lastPath()).isNull();
    }

    @Test
    void gatewayHealthIsUp() {
        client.get().uri("/actuator/health").exchange().expectStatus().isOk()
                .expectBody().jsonPath("$.status").isEqualTo("UP");
    }
}
