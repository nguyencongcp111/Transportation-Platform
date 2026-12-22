package com.transportation.transport.fleet;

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
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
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

/** Task 17: coaches and limousines (C11 plates, C5 layout lock, C2 isolation). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class VehicleManagementTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    record Fleet(ProviderFixtures.Fixture provider, UUID type, UUID layout) {
    }

    Fleet a;

    Fleet fleet() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        UUID seatClass = FleetRequests.seatClass(mvc, p.bearer(), "Thường");
        return new Fleet(p, FleetRequests.vehicleType(mvc, p.bearer(), "Limousine 9 chỗ", "LIMOUSINE"),
                FleetRequests.layout(mvc, p.bearer(), "LIMOUSINE_9", seatClass));
    }

    @BeforeEach
    void setUp() throws Exception {
        a = fleet();
    }

    /** A fresh valid plate, so tests sharing one database never collide by accident. */
    static String plate() {
        return "29F-%03d.%02d".formatted(ThreadLocalRandom.current().nextInt(1000), ThreadLocalRandom.current().nextInt(100));
    }

    static String json(String plate, UUID type, UUID layout) {
        return "{\"plate\":\"%s\",\"vehicleTypeId\":\"%s\",\"layoutId\":\"%s\"}".formatted(plate, type, layout);
    }

    ResultActions register(Fleet f, String plate) throws Exception {
        return mvc.perform(post("/api/vehicles").header("Authorization", f.provider().bearer())
                .contentType(APPLICATION_JSON).content(json(plate, f.type(), f.layout())));
    }

    UUID registered(Fleet f, String plate) throws Exception {
        String body = register(f, plate).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.vehicleId"));
    }

    @Test
    void providerRegistersVehicle() throws Exception {
        String plate = plate();
        UUID id = registered(a, plate);
        mvc.perform(get("/api/vehicles/{id}", id).header("Authorization", a.provider().bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plate").value(plate))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.inUse").value(false))
                .andExpect(jsonPath("$.vehicleType.category").value("LIMOUSINE"))
                .andExpect(jsonPath("$.layout.seatCount").value(9));
        mvc.perform(get("/api/vehicles").header("Authorization", a.provider().bearer()))
                .andExpect(jsonPath("$[*].vehicleId", Matchers.contains(id.toString())));
    }

    @Test
    void samePlateWrittenDifferentlyIsRejected() throws Exception {
        String digits = "%05d".formatted(ThreadLocalRandom.current().nextInt(100_000));
        UUID mine = registered(a, "29b-" + digits.substring(0, 3) + "." + digits.substring(3));
        Fleet b = fleet();
        register(b, "29B " + digits)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PLATE_ALREADY_REGISTERED"));
        mvc.perform(put("/api/vehicles/{id}", mine).header("Authorization", a.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json("29B" + digits, a.type(), a.layout())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plate").value("29B" + digits));
    }

    @Test
    void concurrentRegistrationOfSamePlate() throws Exception {
        String plate = plate();
        Fleet b = fleet();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Integer> statuses = new ArrayList<>();
        try {
            List<Future<Integer>> results = new ArrayList<>();
            for (Fleet f : List.of(a, b)) {
                results.add(pool.submit(() -> {
                    start.await();
                    return register(f, plate).andReturn().getResponse().getStatus();
                }));
            }
            start.countDown();
            for (Future<Integer> r : results) {
                statuses.add(r.get());
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(statuses).containsExactlyInAnyOrder(201, 409);
    }

    @Test
    void foreignVehicleTypeOrLayoutIsRejected() throws Exception {
        Fleet b = fleet();
        mvc.perform(post("/api/vehicles").header("Authorization", b.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json(plate(), a.type(), b.layout())))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VEHICLE_TYPE_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("vehicleTypeId"));
        mvc.perform(post("/api/vehicles").header("Authorization", b.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json(plate(), b.type(), a.layout())))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("layoutId"));
    }

    @Test
    void vehicleWithTripOnSaleKeepsItsLayout() throws Exception {
        UUID vehicle = registered(a, plate());
        UUID seatClass = FleetRequests.seatClass(mvc, a.provider().bearer(), "VIP");
        UUID otherLayout = FleetRequests.layout(mvc, a.provider().bearer(), "SEATER_28", seatClass);
        UUID otherType = FleetRequests.vehicleType(mvc, a.provider().bearer(), "Xe khách 28 chỗ", "COACH");
        UUID route = UUID.randomUUID();
        jdbc.update("insert into route (id, provider_id, name, status, created_at, updated_at)"
                + " values (?, ?, 'R', 'ACTIVE', now(), now())", route, a.provider().providerId());
        jdbc.update("insert into trip (id, provider_id, route_id, vehicle_id, departure_time, status, created_at, updated_at)"
                + " values (?, ?, ?, ?, now() + interval '1 day', 'ON_SALE', now(), now())", UUID.randomUUID(),
                a.provider().providerId(), route, vehicle);
        String plate = jdbc.queryForObject("select plate from vehicle where id = ?", String.class, vehicle);
        mvc.perform(put("/api/vehicles/{id}", vehicle).header("Authorization", a.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json(plate, a.type(), otherLayout)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VEHICLE_IN_USE"));
        mvc.perform(put("/api/vehicles/{id}", vehicle).header("Authorization", a.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json(plate, otherType, a.layout())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inUse").value(true))
                .andExpect(jsonPath("$.vehicleType.category").value("COACH"));
        mvc.perform(put("/api/vehicles/{id}/status", vehicle).header("Authorization", a.provider().bearer())
                        .contentType(APPLICATION_JSON).content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("INACTIVE"));
    }

    @Test
    void otherProviderCannotSeeVehicle() throws Exception {
        UUID vehicle = registered(a, plate());
        Fleet b = fleet();
        mvc.perform(get("/api/vehicles/{id}", vehicle).header("Authorization", b.provider().bearer()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("VEHICLE_NOT_FOUND"));
        mvc.perform(put("/api/vehicles/{id}", vehicle).header("Authorization", b.provider().bearer())
                        .contentType(APPLICATION_JSON).content(json(plate(), b.type(), b.layout())))
                .andExpect(status().isNotFound());
        mvc.perform(put("/api/vehicles/{id}/status", vehicle).header("Authorization", b.provider().bearer())
                        .contentType(APPLICATION_JSON).content("{\"status\":\"INACTIVE\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/vehicles").header("Authorization", b.provider().bearer()))
                .andExpect(jsonPath("$", Matchers.hasSize(0)));
    }

    @Test
    void invalidPlateReturns422() throws Exception {
        register(a, "ABC")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.errors[0].field").value("plate"));
    }
}
