package com.transportation.transport.common.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * Who may call each endpoint. A new endpoint must be added to {@link #ENDPOINTS}, otherwise
 * {@link #everyEndpointIsClassified} fails. Bodies are valid, so only the access rules can refuse a request.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class EndpointAccessTest {

    enum Access {
        PUBLIC, SIGNED_IN, ADMIN, PROVIDER
    }

    record Endpoint(Access access, String method, String path, String body) {

        Endpoint(Access access, String method, String path) {
            this(access, method, path, null);
        }

        String key() {
            return method + " " + path;
        }

        @Override
        public String toString() {
            return key();
        }
    }

    static final UUID ID = UUID.randomUUID();
    static final String FARES = "[{\"seatClassId\":\"%s\",\"price\":250000}]".formatted(ID);
    static final String ROUTE = """
            {"name":"R","stops":[{"stopId":"%s","offsetMin":0,"pickup":true,"dropoff":false},
             {"stopId":"%s","offsetMin":60,"pickup":false,"dropoff":true}]}""".formatted(ID, UUID.randomUUID());
    static final String VEHICLE = "{\"plate\":\"29B-123.45\",\"vehicleTypeId\":\"%s\",\"layoutId\":\"%s\"}"
            .formatted(ID, ID);
    static final String VEHICLE_TYPE = "{\"name\":\"Xe\",\"category\":\"COACH\"}";
    static final String SEAT_CLASS = "{\"name\":\"Thường\",\"amenities\":[]}";
    static final String INACTIVE = "{\"status\":\"INACTIVE\"}";
    static final String TRIP = """
            {"routeId":"%s","vehicleId":"%s","departureDate":"2026-12-20","departureTime":"08:00","fares":%s}"""
            .formatted(ID, ID, FARES);

    static final List<Endpoint> ENDPOINTS = List.of(
            new Endpoint(Access.PUBLIC, "GET", "/api/stops/suggestions"),
            new Endpoint(Access.PUBLIC, "GET", "/api/trips/search"),
            new Endpoint(Access.PUBLIC, "GET", "/api/trips/{tripId}"),

            new Endpoint(Access.SIGNED_IN, "GET", "/api/providers/me/application"),
            new Endpoint(Access.SIGNED_IN, "PUT", "/api/providers/me/application", """
                    {"name":"Nhà xe","taxCode":"0101234567","address":"Hà Nội","phone":"0900000000",
                     "email":"p@demo.local"}"""),

            new Endpoint(Access.ADMIN, "GET", "/api/providers"),
            new Endpoint(Access.ADMIN, "GET", "/api/providers/{providerId}"),
            new Endpoint(Access.ADMIN, "POST", "/api/providers/{providerId}/approve", "{\"expectedVersion\":0}"),
            new Endpoint(Access.ADMIN, "POST", "/api/providers/{providerId}/reject",
                    "{\"reason\":\"Thiếu giấy tờ\",\"expectedVersion\":0}"),

            new Endpoint(Access.PROVIDER, "POST", "/api/stops",
                    "{\"name\":\"Bến\",\"ward\":\"P. Từ Liêm\",\"province\":\"Hà Nội\"}"),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/overview"),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/seat-classes"),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/seat-classes", SEAT_CLASS),
            new Endpoint(Access.PROVIDER, "PUT", "/api/providers/me/seat-classes/{seatClassId}", SEAT_CLASS),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/seat-layout-templates"),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/seat-layouts"),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/seat-layouts",
                    "{\"name\":\"Sơ đồ\",\"templateCode\":\"SLEEPER_36\",\"defaultSeatClassId\":\"%s\"}".formatted(ID)),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/seat-layouts/custom",
                    ("{\"name\":\"Sơ đồ\",\"rows\":1,\"cols\":1,\"seatCount\":1,\"defaultSeatClassId\":\"%s\","
                            + "\"seats\":[{\"seatCode\":\"A01\",\"row\":1,\"col\":1}]}").formatted(ID)),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/seat-layouts/{layoutId}"),
            new Endpoint(Access.PROVIDER, "PUT", "/api/providers/me/seat-layouts/{layoutId}/seat-name",
                    "{\"seatCode\":\"A01\",\"newSeatCode\":\"VIP 01\"}"),
            new Endpoint(Access.PROVIDER, "PUT", "/api/providers/me/seat-layouts/{layoutId}/seat-classes",
                    "{\"assignments\":[{\"seatCode\":\"A01\",\"seatClassId\":\"%s\"}]}".formatted(ID)),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/vehicle-types"),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/vehicle-types", VEHICLE_TYPE),
            new Endpoint(Access.PROVIDER, "PUT", "/api/providers/me/vehicle-types/{vehicleTypeId}", VEHICLE_TYPE),
            new Endpoint(Access.PROVIDER, "GET", "/api/vehicles"),
            new Endpoint(Access.PROVIDER, "POST", "/api/vehicles", VEHICLE),
            new Endpoint(Access.PROVIDER, "GET", "/api/vehicles/{vehicleId}"),
            new Endpoint(Access.PROVIDER, "PUT", "/api/vehicles/{vehicleId}", VEHICLE),
            new Endpoint(Access.PROVIDER, "PUT", "/api/vehicles/{vehicleId}/status", INACTIVE),
            new Endpoint(Access.PROVIDER, "GET", "/api/routes"),
            new Endpoint(Access.PROVIDER, "POST", "/api/routes", ROUTE),
            new Endpoint(Access.PROVIDER, "GET", "/api/routes/{routeId}"),
            new Endpoint(Access.PROVIDER, "PUT", "/api/routes/{routeId}", ROUTE),
            new Endpoint(Access.PROVIDER, "PUT", "/api/routes/{routeId}/status", INACTIVE),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/trips"),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/trips", TRIP),
            new Endpoint(Access.PROVIDER, "GET", "/api/providers/me/trips/{tripId}"),
            new Endpoint(Access.PROVIDER, "PUT", "/api/providers/me/trips/{tripId}", TRIP),
            new Endpoint(Access.PROVIDER, "DELETE", "/api/providers/me/trips/{tripId}"),
            new Endpoint(Access.PROVIDER, "POST", "/api/providers/me/trip-schedules", """
                    {"routeId":"%s","vehicleId":"%s","departureTime":"08:00","startDate":"2026-12-21",
                     "endDate":"2026-12-27","daysOfWeek":[1],"fares":%s}""".formatted(ID, ID, FARES)),
            new Endpoint(Access.PROVIDER, "POST", "/api/trips/{tripId}/opening"),
            new Endpoint(Access.PROVIDER, "POST", "/api/trips/{tripId}/sale-state", "{\"status\":\"SALE_CLOSED\"}"));

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping mappings;

    static Stream<Endpoint> endpoints(Access... groups) {
        return ENDPOINTS.stream().filter(e -> Set.of(groups).contains(e.access()));
    }

    static Stream<Endpoint> publicOnes() {
        return endpoints(Access.PUBLIC);
    }

    static Stream<Endpoint> notPublic() {
        return endpoints(Access.SIGNED_IN, Access.ADMIN, Access.PROVIDER);
    }

    static Stream<Endpoint> adminOrProvider() {
        return endpoints(Access.ADMIN, Access.PROVIDER);
    }

    static Stream<Endpoint> admin() {
        return endpoints(Access.ADMIN);
    }

    static Stream<Endpoint> provider() {
        return endpoints(Access.PROVIDER);
    }

    ResultActions call(Endpoint endpoint, String bearer) throws Exception {
        var request = request(HttpMethod.valueOf(endpoint.method()), endpoint.path().replaceAll("\\{\\w+}", ID.toString()));
        if (endpoint.body() != null) {
            request.contentType(APPLICATION_JSON).content(endpoint.body());
        }
        if (bearer != null) {
            request.header("Authorization", bearer);
        }
        return mvc.perform(request);
    }

    @Test
    void everyEndpointIsClassified() {
        Set<String> actual = mappings.getHandlerMethods().entrySet().stream()
                // Probe controllers live in the test sources.
                .filter(e -> !e.getValue().getBeanType().getProtectionDomain().getCodeSource().getLocation().getPath()
                        .contains("test-classes"))
                .flatMap(e -> e.getKey().getPatternValues().stream()
                        .filter(path -> path.startsWith("/api/"))
                        .flatMap(path -> e.getKey().getMethodsCondition().getMethods().stream()
                                .map(method -> method + " " + path)))
                .collect(Collectors.toSet());
        assertThat(ENDPOINTS.stream().map(Endpoint::key)).containsExactlyInAnyOrderElementsOf(actual);
    }

    @ParameterizedTest
    @MethodSource("publicOnes")
    void anonymousMayRead(Endpoint endpoint) throws Exception {
        assertThat(call(endpoint, null).andReturn().getResponse().getStatus()).isNotIn(401, 403);
    }

    @ParameterizedTest
    @MethodSource("notPublic")
    void anonymousIsRejected(Endpoint endpoint) throws Exception {
        call(endpoint, null).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @MethodSource("adminOrProvider")
    void customerIsForbidden(Endpoint endpoint) throws Exception {
        call(endpoint, TestTokens.bearer(UUID.randomUUID(), "customer")).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @ParameterizedTest
    @MethodSource("admin")
    void providerCannotUseAdminEndpoints(Endpoint endpoint) throws Exception {
        call(endpoint, ProviderFixtures.approvedProvider(jdbc).bearer()).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    /** Only an approved provider may manage its catalog and open trips for sale. */
    @ParameterizedTest
    @MethodSource("provider")
    void staffOfUnapprovedProviderIsDenied(Endpoint endpoint) throws Exception {
        call(endpoint, ProviderFixtures.withStatus(jdbc, "PENDING").bearer()).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROVIDER_ACCESS_DENIED"));
    }
}
