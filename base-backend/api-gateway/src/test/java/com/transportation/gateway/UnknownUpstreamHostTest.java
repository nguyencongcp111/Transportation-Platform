package com.transportation.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.reactive.server.WebTestClient;

/** A misconfigured upstream host (".invalid" never resolves, RFC 2606) is reported as unavailable. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "IDENTITY_SERVICE_URL=http://identity-service.invalid:8081")
@AutoConfigureWebTestClient(timeout = "20s")
@ActiveProfiles("test")
class UnknownUpstreamHostTest {

    @Autowired
    WebTestClient client;

    @Test
    void unknownHostReturns503Problem() {
        client.get().uri("/api/users/ping").exchange()
                .expectStatus().isEqualTo(503)
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectBody()
                .jsonPath("$.code").isEqualTo("SERVICE_UNAVAILABLE")
                .jsonPath("$.detail").isEqualTo("The upstream service is unavailable.");
    }
}
