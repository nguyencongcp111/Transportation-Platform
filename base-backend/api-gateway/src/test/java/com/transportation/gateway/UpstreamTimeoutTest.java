package com.transportation.gateway;

import java.time.Duration;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.cloud.gateway.server.webflux.httpclient.response-timeout=500ms")
@AutoConfigureWebTestClient(timeout = "10s")
@ActiveProfiles("test")
class UpstreamTimeoutTest {

    static final StubUpstream upstream = new StubUpstream();

    @DynamicPropertySource
    static void identityUrl(DynamicPropertyRegistry registry) {
        registry.add("IDENTITY_SERVICE_URL", upstream::url);
    }

    @AfterAll
    static void stopUpstream() {
        upstream.close();
    }

    @Autowired
    WebTestClient client;

    @Test
    void slowUpstreamReturns504Problem() {
        upstream.delay(Duration.ofSeconds(2));
        client.get().uri("/api/users/ping").exchange()
                .expectStatus().isEqualTo(504)
                .expectHeader().contentTypeCompatibleWith("application/problem+json")
                .expectBody()
                .jsonPath("$.code").isEqualTo("GATEWAY_TIMEOUT")
                .jsonPath("$.detail").isEqualTo("The upstream service did not respond in time.");
    }
}
