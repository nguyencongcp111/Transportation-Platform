package com.transportation.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

/** Errors raised by the gateway itself; the identity upstream points to a closed port. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
@ActiveProfiles("test")
class GatewayErrorsTest {

    @DynamicPropertySource
    static void unreachableIdentity(DynamicPropertyRegistry registry) {
        registry.add("IDENTITY_SERVICE_URL", () -> "http://localhost:" + closedPort());
    }

    @Autowired
    WebTestClient client;

    @Test
    void unknownRouteReturns404Problem() {
        var result = client.get().uri("/api/unknown").exchange()
                .expectStatus().isNotFound()
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectBody()
                .jsonPath("$.code").isEqualTo("ROUTE_NOT_FOUND")
                .jsonPath("$.detail").isEqualTo("No route matches this path.")
                .jsonPath("$.instance").isEqualTo("/api/unknown")
                .jsonPath("$.requestId").isNotEmpty()
                .returnResult();
        String header = result.getResponseHeaders().getFirst("X-Request-Id");
        assertThat(header).isNotBlank();
        assertThat(new String(result.getResponseBodyContent(), StandardCharsets.UTF_8)).contains(header);
    }

    @Test
    void upstreamDownReturns503ProblemWithoutInternalDetails() {
        client.get().uri("/api/users/ping").header("X-Request-Id", "down-1").exchange()
                .expectStatus().isEqualTo(503)
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectHeader().valueEquals("X-Request-Id", "down-1")
                .expectBody()
                .jsonPath("$.code").isEqualTo("SERVICE_UNAVAILABLE")
                .jsonPath("$.detail").isEqualTo("The upstream service is unavailable.")
                .jsonPath("$.requestId").isEqualTo("down-1")
                .consumeWith(r -> assertThat(new String(r.getResponseBody(), StandardCharsets.UTF_8))
                        .doesNotContainIgnoringCase("connection refused")
                        .doesNotContainIgnoringCase("exception"));
    }

    @Test
    void wrongMethodOnGatewayEndpointReturns405Problem() {
        client.post().uri("/actuator/health").exchange()
                .expectStatus().isEqualTo(405)
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectBody().jsonPath("$.code").isEqualTo("METHOD_NOT_ALLOWED");
    }

    private static int closedPort() {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
