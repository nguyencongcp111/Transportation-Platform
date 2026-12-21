package com.transportation.ride.fare;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.support.TestJwtConfig;
import com.transportation.ride.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
@Transactional
class VehicleTypeControllerTest {

    static final UUID ADMIN = UUID.fromString("00000000-0000-0000-0000-0000000000a9");
    static final UUID CUSTOMER = UUID.fromString("00000000-0000-0000-0000-0000000000c9");

    @Autowired
    MockMvc mvc;

    ResultActions addFare(String code, String body, String role) throws Exception {
        return mvc.perform(post("/api/taxi/vehicle-types/{code}/fare-rules", code)
                .header("Authorization", TestTokens.bearer(ADMIN, role))
                .contentType(APPLICATION_JSON).content(body));
    }

    static String fare(long base, long perKm, long perMinute, long minimum) {
        return "{\"baseFare\":%d,\"pricePerKm\":%d,\"pricePerMinute\":%d,\"minimumFare\":%d}"
                .formatted(base, perKm, perMinute, minimum);
    }

    @Test
    void listsTwoTypesWithDefaultFares() throws Exception {
        mvc.perform(get("/api/taxi/vehicle-types").header("Authorization", TestTokens.bearer(CUSTOMER, "customer")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].code").value("TAXI_4"))
                .andExpect(jsonPath("$[0].name").value("Taxi 4 chỗ"))
                .andExpect(jsonPath("$[0].seatCount").value(4))
                .andExpect(jsonPath("$[0].currentFare.version").value(1))
                .andExpect(jsonPath("$[0].currentFare.baseFare").value(12000))
                .andExpect(jsonPath("$[0].currentFare.minimumFare").value(25000))
                .andExpect(jsonPath("$[1].code").value("TAXI_7"))
                .andExpect(jsonPath("$[1].currentFare.pricePerKm").value(14000));
    }

    @Test
    void anonymousGets401() throws Exception {
        mvc.perform(get("/api/taxi/vehicle-types"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void adminAddsVersionThatBecomesCurrent() throws Exception {
        addFare("TAXI_4", fare(13000, 12000, 600, 26000), "admin")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(2))
                .andExpect(jsonPath("$.baseFare").value(13000))
                .andExpect(jsonPath("$.createdBy").value(ADMIN.toString()))
                .andExpect(jsonPath("$.effectiveFrom").value(FixedClockConfig.NOW.toString()));
        mvc.perform(get("/api/taxi/vehicle-types").header("Authorization", TestTokens.bearer(CUSTOMER, "customer")))
                .andExpect(jsonPath("$[0].currentFare.version").value(2))
                .andExpect(jsonPath("$[0].currentFare.pricePerKm").value(12000));
        mvc.perform(get("/api/taxi/vehicle-types/TAXI_4/fare-rules").header("Authorization", TestTokens.bearer(ADMIN, "admin")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].version").value(2))
                .andExpect(jsonPath("$[1].version").value(1));
    }

    @Test
    void nonAdminCannotChangeFares() throws Exception {
        addFare("TAXI_4", fare(13000, 12000, 600, 26000), "driver")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get("/api/taxi/vehicle-types/TAXI_4/fare-rules").header("Authorization", TestTokens.bearer(ADMIN, "driver")))
                .andExpect(status().isForbidden());
    }

    @Test
    void validatesFareValues() throws Exception {
        addFare("TAXI_4", fare(10_000_001, -1, 500, 0), "admin")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("baseFare", "pricePerKm", "minimumFare")));
    }

    @Test
    void unknownTypeReturns404() throws Exception {
        addFare("TAXI_9", fare(13000, 12000, 600, 26000), "admin")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("VEHICLE_TYPE_NOT_FOUND"));
    }
}
