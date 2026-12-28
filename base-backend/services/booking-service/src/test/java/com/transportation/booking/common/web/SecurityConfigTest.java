package com.transportation.booking.common.web;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.FixedClockConfig;
import com.transportation.booking.TestcontainersConfiguration;
import com.transportation.booking.support.TestJwtConfig;
import com.transportation.booking.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class, HoldProbeController.class})
class SecurityConfigTest {

    static final UUID USER = UUID.fromString("00000000-0000-0000-0000-00000000aa01");

    @Autowired
    MockMvc mvc;

    static String expired() {
        // Far enough past the default clock skew (60 s) of the timestamp validator.
        return "Bearer " + TestTokens.issue(USER, FixedClockConfig.NOW.minusSeconds(120), TestTokens.ISSUER, "customer");
    }

    @Test
    void holdsNeedAToken() throws Exception {
        mvc.perform(get("/api/holds/probe"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void holdsNeedTheCustomerRole() throws Exception {
        mvc.perform(get("/api/holds/probe").header("Authorization", TestTokens.bearer(USER, "provider")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void customerTokenIsAccepted() throws Exception {
        mvc.perform(get("/api/holds/probe").header("Authorization", TestTokens.bearer(USER, "customer")))
                .andExpect(status().isOk())
                .andExpect(content().string(USER.toString()));
    }

    @Test
    void expiredOrForeignTokenIsRejected() throws Exception {
        mvc.perform(get("/api/holds/probe").header("Authorization", expired()))
                .andExpect(status().isUnauthorized());
        String foreign = TestTokens.issue(USER, FixedClockConfig.NOW.plusSeconds(600), "someone-else", "customer");
        mvc.perform(get("/api/holds/probe").header("Authorization", "Bearer " + foreign))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void seatMapIgnoresAnExpiredToken() throws Exception {
        mvc.perform(get("/api/trips/{tripId}/seats", UUID.randomUUID()).header("Authorization", expired()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_NOT_FOUND"));
    }

    @Test
    void internalApiStillUsesItsOwnToken() throws Exception {
        String body = "{\"tripIds\":[\"%s\"]}".formatted(UUID.randomUUID());
        mvc.perform(post("/internal/inventory/availability/batch").header("X-Internal-Token", "test-internal-token")
                        .contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(post("/internal/inventory/availability/batch")
                        .header("Authorization", TestTokens.bearer(USER, "customer"))
                        .contentType(APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void anythingElseNeedsAToken() throws Exception {
        mvc.perform(get("/api/bookings")).andExpect(status().isUnauthorized());
    }

    @Test
    void apiExceptionPropertiesReachTheBody() throws Exception {
        mvc.perform(get("/api/holds/probe/properties").header("Authorization", TestTokens.bearer(USER, "customer")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("X"))
                .andExpect(jsonPath("$.unavailableSeats[0]").value("a"));
    }
}
