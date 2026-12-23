package com.transportation.transport.route;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Task 16: a provider manages its routes and the order of their stops (plan C2, C4, C5, C7). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class RouteManagementTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderFixtures.Fixture provider;
    UUID a;
    UUID b;
    UUID c;

    @BeforeEach
    void setUp() {
        provider = ProviderFixtures.approvedProvider(jdbc);
        a = stop("Bến A");
        b = stop("Bến B");
        c = stop("Bến C");
    }

    UUID stop(String name) {
        UUID id = UUID.randomUUID();
        String unique = name + " " + id.toString().substring(0, 8);
        jdbc.update("insert into stop (id, name, name_normalized, province, created_at, updated_at)"
                + " values (?, ?, ?, 'Hà Nội', now(), now())", id, unique, unique.toLowerCase());
        return id;
    }

    static String stopJson(UUID id, int offset, boolean pickup, boolean dropoff) {
        return "{\"stopId\":\"%s\",\"offsetMin\":%d,\"pickup\":%s,\"dropoff\":%s}".formatted(id, offset, pickup, dropoff);
    }

    String body(String name, String... stops) {
        return "{\"name\":\"%s\",\"stops\":[%s]}".formatted(name, String.join(",", stops));
    }

    String threeStops(String name) {
        return body(name, stopJson(a, 0, true, false), stopJson(b, 60, true, true), stopJson(c, 150, false, true));
    }

    ResultActions create(String bearer, String json) throws Exception {
        return mvc.perform(post("/api/routes").header("Authorization", bearer).contentType(APPLICATION_JSON).content(json));
    }

    ResultActions update(String bearer, UUID routeId, String json) throws Exception {
        return mvc.perform(put("/api/routes/{id}", routeId).header("Authorization", bearer)
                .contentType(APPLICATION_JSON).content(json));
    }

    UUID createRoute() throws Exception {
        String json = create(provider.bearer(), threeStops("Hà Nội - Hải Phòng")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(json, "$.routeId"));
    }

    List<UUID> storedOrder(UUID routeId) {
        return jdbc.queryForList("select stop_id from route_stop where route_id = ? order by stop_seq", UUID.class,
                routeId);
    }

    void tripWithStatus(UUID routeId, String tripStatus) {
        CatalogFixtures vehicles = new CatalogFixtures(jdbc).create("APPROVED", true);
        jdbc.update("insert into trip (id, provider_id, route_id, vehicle_id, departure_time, status, created_at, updated_at)"
                + " values (?, ?, ?, ?, now() + interval '2 days', ?, now(), now())", UUID.randomUUID(),
                provider.providerId(), routeId, vehicles.vehicleId, tripStatus);
    }

    @Test
    void providerCreatesAndReadsRoute() throws Exception {
        UUID routeId = createRoute();
        mvc.perform(get("/api/routes/{id}", routeId).header("Authorization", provider.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Hà Nội - Hải Phòng"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.inUse").value(false))
                .andExpect(jsonPath("$.stops[*].stopId", Matchers.contains(a.toString(), b.toString(), c.toString())))
                .andExpect(jsonPath("$.stops[*].stopSeq", Matchers.contains(1, 2, 3)))
                .andExpect(jsonPath("$.stops[1].offsetMin").value(60))
                .andExpect(jsonPath("$.stops[1].pickup").value(true))
                .andExpect(jsonPath("$.stops[1].dropoff").value(true));
        mvc.perform(get("/api/routes").header("Authorization", provider.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].routeId").value(routeId.toString()))
                .andExpect(jsonPath("$[0].stopCount").value(3))
                .andExpect(jsonPath("$[0].firstStopName", Matchers.startsWith("Bến A")))
                .andExpect(jsonPath("$[0].lastStopName", Matchers.startsWith("Bến C")));
    }

    @Test
    void routeListShowsFullAddresses() throws Exception {
        jdbc.update("update stop set address = 'Số 20 Phạm Hùng', ward = 'P. Từ Liêm' where id = ?", a);
        jdbc.update("update stop set province = 'Hà Nam' where id = ?", c);
        UUID routeId = createRoute();
        mvc.perform(get("/api/routes").header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$[0].firstStopAddress").value("Số 20 Phạm Hùng, P. Từ Liêm, Hà Nội"))
                .andExpect(jsonPath("$[0].lastStopAddress").value("Hà Nam"));
        mvc.perform(get("/api/routes/{id}", routeId).header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$.stops[0].ward").value("P. Từ Liêm"));
    }

    @Test
    void reorderingStopsReplacesTheList() throws Exception {
        UUID routeId = createRoute();
        update(provider.bearer(), routeId, body("Hà Nội - Hải Phòng", stopJson(c, 0, true, false),
                stopJson(a, 45, true, true), stopJson(b, 90, false, true)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stops[*].stopSeq", Matchers.contains(1, 2, 3)));
        assertThat(storedOrder(routeId)).containsExactly(c, a, b);
    }

    @Test
    void invalidStopListsAreRejected() throws Exception {
        UUID routeId = createRoute();
        update(provider.bearer(), routeId, body("X", stopJson(a, 0, true, false), stopJson(b, 0, false, true)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[0].field").value("stops[1].offsetMin"));
        assertThat(storedOrder(routeId)).containsExactly(a, b, c);
        create(provider.bearer(), body("Y", stopJson(a, 0, true, true)))
                .andExpect(status().isUnprocessableContent());
    }

    @Test
    void unknownStopIsRejected() throws Exception {
        create(provider.bearer(), body("Z", stopJson(a, 0, true, false), stopJson(UUID.randomUUID(), 30, false, true)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("STOP_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("stops[1].stopId"));
    }

    @Test
    void routeWithTripOnSaleKeepsItsStops() throws Exception {
        UUID routeId = createRoute();
        tripWithStatus(routeId, "ON_SALE");
        mvc.perform(get("/api/routes/{id}", routeId).header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$.inUse").value(true));
        update(provider.bearer(), routeId, body("Hà Nội - Hải Phòng", stopJson(a, 0, true, false),
                stopJson(c, 150, false, true)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROUTE_IN_USE"));
        assertThat(storedOrder(routeId)).containsExactly(a, b, c);
        update(provider.bearer(), routeId, threeStops("Hà Nội - Hải Phòng (cao tốc)"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Hà Nội - Hải Phòng (cao tốc)"));
        mvc.perform(put("/api/routes/{id}/status", routeId).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INACTIVE"));
    }

    @Test
    void draftTripDoesNotLockTheRoute() throws Exception {
        UUID routeId = createRoute();
        tripWithStatus(routeId, "DRAFT");
        update(provider.bearer(), routeId, body("Ngắn", stopJson(a, 0, true, false), stopJson(c, 150, false, true)))
                .andExpect(status().isOk());
        assertThat(storedOrder(routeId)).containsExactly(a, c);
    }

    @Test
    void otherProviderCannotSeeOrChangeRoute() throws Exception {
        UUID routeId = createRoute();
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        mvc.perform(get("/api/routes/{id}", routeId).header("Authorization", other.bearer()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ROUTE_NOT_FOUND"));
        update(other.bearer(), routeId, threeStops("Chiếm")).andExpect(status().isNotFound());
        mvc.perform(put("/api/routes/{id}/status", routeId).header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/routes").header("Authorization", other.bearer()))
                .andExpect(jsonPath("$[*].routeId", Matchers.not(Matchers.hasItem(routeId.toString()))));
        assertThat(jdbc.queryForObject("select name from route where id = ?", String.class, routeId))
                .isEqualTo("Hà Nội - Hải Phòng");
    }

    @Test
    void concurrentStopReplacementsLeaveOneValidList() throws Exception {
        UUID routeId = createRoute();
        String first = body("R", stopJson(a, 0, true, false), stopJson(c, 100, false, true));
        String second = body("R", stopJson(b, 0, true, false), stopJson(c, 80, true, true), stopJson(a, 200, false, true));
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (String json : List.of(first, second)) {
                results.add(pool.submit(() -> {
                    start.await();
                    return update(provider.bearer(), routeId, json).andReturn().getResponse().getStatus();
                }));
            }
            start.countDown();
            for (Future<Integer> r : results) {
                assertThat(r.get()).isEqualTo(200);
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(storedOrder(routeId)).isIn(List.of(a, c), List.of(b, c, a));
    }
}
