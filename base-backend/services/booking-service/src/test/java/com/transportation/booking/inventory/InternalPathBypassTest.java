package com.transportation.booking.inventory;

import static com.transportation.booking.inventory.InventoryRequests.init;
import static com.transportation.booking.inventory.InventoryRequests.threeSeats;
import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/**
 * Real HTTP (not MockMvc): the servlet container and Spring MVC decode the path before matching a
 * handler, so the token check must not be skipped for spellings of /internal/ that still reach it.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class InternalPathBypassTest {

    static final String DEPARTURE = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();

    @LocalServerPort
    int port;

    @Autowired
    JdbcTemplate jdbc;

    final HttpClient http = HttpClient.newHttpClient();

    @ParameterizedTest
    @ValueSource(strings = {"/%69nternal/trips/{id}/inventory", "/internal;x=1/trips/{id}/inventory",
            "//internal/trips/{id}/inventory", "/%2569nternal/trips/{id}/inventory"})
    void encodedOrAlternativeInternalPathsStillNeedTheToken(String template) throws Exception {
        UUID tripId = UUID.randomUUID();
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + template.replace("{id}", tripId.toString())))
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(init(DEPARTURE, threeSeats(1), true)))
                .build();

        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());

        Integer created = jdbc.queryForObject("select count(*) from trip_inventory where trip_id = ?", Integer.class,
                tripId);
        assertThat(created).as("inventory created without token via " + template, "").isZero();
        assertThat(response.statusCode() / 100).as("status class for " + template, "").isNotEqualTo(2);
    }
}
