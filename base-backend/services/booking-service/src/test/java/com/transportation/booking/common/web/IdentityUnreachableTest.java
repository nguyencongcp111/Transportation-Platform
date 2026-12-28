package com.transportation.booking.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.FixedClockConfig;
import com.transportation.booking.TestcontainersConfiguration;
import com.transportation.booking.support.TestTokens;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/** The production token check with nobody answering at the JWKS address; real HTTP, for the error dispatch. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "booking.security.jwt.jwk-set-uri=http://localhost:1/jwks")
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class IdentityUnreachableTest {

    @LocalServerPort
    int port;

    final HttpClient http = HttpClient.newHttpClient();

    HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Authorization", TestTokens.bearer(UUID.randomUUID(), "customer")).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void onlyHoldsNeedIdentity() throws Exception {
        HttpResponse<String> seats = get("/api/trips/" + UUID.randomUUID() + "/seats");
        assertThat(seats.statusCode()).isEqualTo(404);
        assertThat(seats.body()).contains("TRIP_INVENTORY_NOT_FOUND");

        HttpResponse<String> hold = get("/api/holds/current?tripId=" + UUID.randomUUID());
        assertThat(hold.statusCode()).as(hold.body()).isEqualTo(401);
        assertThat(hold.body()).contains("\"code\":\"UNAUTHORIZED\"").doesNotContain("Exception");
    }
}
