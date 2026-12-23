package com.transportation.transport.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Two approved providers: the second one never sees or changes what belongs to the first. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class ProviderIsolationTest {

    record Call(String method, String path, UUID id, String body) {
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderTripFixtures owner;
    ProviderTripFixtures other;
    UUID ownersTrip;
    UUID othersTrip;

    @BeforeEach
    void setUp() {
        owner = new ProviderTripFixtures(jdbc);
        other = new ProviderTripFixtures(jdbc);
        ownersTrip = owner.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
        othersTrip = other.catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(2)), "DRAFT");
    }

    ResultActions asOther(Call call) throws Exception {
        var request = request(HttpMethod.valueOf(call.method()), call.path(), call.id())
                .header("Authorization", other.bearer);
        if (call.body() != null) {
            request.contentType(APPLICATION_JSON).content(call.body());
        }
        return mvc.perform(request);
    }

    /** Everything the owner has, as text. */
    String ownersData() {
        UUID provider = owner.catalog.providerId;
        StringBuilder data = new StringBuilder();
        for (String table : List.of("route", "vehicle", "vehicle_type", "vehicle_layout", "seat_class", "trip")) {
            data.append(jdbc.queryForList("select t::text from " + table + " t where provider_id = ? order by id",
                    String.class, provider));
        }
        data.append(jdbc.queryForList("select s::text from route_stop s where route_id = ? order by stop_seq",
                String.class, owner.catalog.routeId));
        data.append(jdbc.queryForList("select s::text from seat s where layout_id = ? order by id", String.class,
                owner.catalog.layoutId));
        data.append(jdbc.queryForList("select f::text from trip_fare f where trip_id = ? order by seat_class_id",
                String.class, ownersTrip));
        return data.toString();
    }

    @Test
    void foreignIdsInPathAre404() throws Exception {
        var mine = owner.catalog;
        // Bodies hold the caller's own valid data: only the id in the path belongs to the other provider.
        String vehicle = "{\"plate\":\"29B-999.99\",\"vehicleTypeId\":\"%s\",\"layoutId\":\"%s\"}"
                .formatted(other.catalog.vehicleTypeId, other.catalog.layoutId);
        String route = """
                {"name":"Đổi","stops":[{"stopId":"%s","offsetMin":0,"pickup":true,"dropoff":false},
                 {"stopId":"%s","offsetMin":60,"pickup":false,"dropoff":true}]}"""
                .formatted(other.catalog.stopA, other.catalog.stopC);
        String seats = "{\"assignments\":[{\"seatCode\":\"A01\",\"seatClassId\":\"%s\"}]}"
                .formatted(other.catalog.classVip);
        String inactive = "{\"status\":\"INACTIVE\"}";
        String trips = "/api/providers/me/trips/{id}";
        List<Call> calls = List.of(
                new Call("GET", "/api/routes/{id}", mine.routeId, null),
                new Call("PUT", "/api/routes/{id}", mine.routeId, route),
                new Call("PUT", "/api/routes/{id}/status", mine.routeId, inactive),
                new Call("GET", "/api/vehicles/{id}", mine.vehicleId, null),
                new Call("PUT", "/api/vehicles/{id}", mine.vehicleId, vehicle),
                new Call("PUT", "/api/vehicles/{id}/status", mine.vehicleId, inactive),
                new Call("GET", "/api/providers/me/seat-layouts/{id}", mine.layoutId, null),
                new Call("PUT", "/api/providers/me/seat-layouts/{id}/seat-classes", mine.layoutId, seats),
                new Call("PUT", "/api/providers/me/seat-classes/{id}", mine.classVip, "{\"name\":\"Đổi\",\"amenities\":[]}"),
                new Call("PUT", "/api/providers/me/vehicle-types/{id}", mine.vehicleTypeId,
                        "{\"name\":\"Đổi\",\"category\":\"LIMOUSINE\"}"),
                new Call("GET", trips, ownersTrip, null),
                new Call("PUT", trips, ownersTrip, other.tripJson("2026-12-20", "08:00")),
                new Call("DELETE", trips, ownersTrip, null),
                new Call("POST", "/api/trips/{id}/opening", ownersTrip, null),
                new Call("POST", "/api/trips/{id}/sale-state", ownersTrip, "{\"status\":\"SALE_CLOSED\"}"));
        String before = ownersData();
        for (Call call : calls) {
            assertThat(asOther(call).andReturn().getResponse().getStatus())
                    .as("%s %s", call.method(), call.path()).isEqualTo(404);
        }
        assertThat(ownersData()).isEqualTo(before);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/routes", "/api/vehicles", "/api/providers/me/vehicle-types",
            "/api/providers/me/seat-classes", "/api/providers/me/seat-layouts",
            "/api/providers/me/trips?from=2026-12-16&to=2026-12-31"})
    void listsOnlyShowOwnData(String path) throws Exception {
        String body = mvc.perform(request(HttpMethod.GET, path).header("Authorization", other.bearer))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(ids(other, othersTrip).stream().filter(body::contains)).isNotEmpty();
        assertThat(ids(owner, ownersTrip).stream().filter(body::contains)).isEmpty();
    }

    static List<String> ids(ProviderTripFixtures p, UUID trip) {
        var c = p.catalog;
        return List.of(c.routeId, c.vehicleId, c.vehicleTypeId, c.layoutId, c.classVip, c.classSleeper, trip).stream()
                .map(UUID::toString).toList();
    }
}
