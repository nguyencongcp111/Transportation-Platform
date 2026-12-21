package com.transportation.transport.common.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Trip search stays public; everything else needs an identity-service access token (design §12.1). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class SecurityTest {

    static final UUID USER = UUID.fromString("00000000-0000-0000-0000-0000000000c1");

    @Autowired
    MockMvc mvc;

    @Test
    void publicSearchEndpointsNeedNoToken() throws Exception {
        mvc.perform(get("/api/trips/search").param("originStopId", UUID.randomUUID().toString())
                        .param("destinationStopId", UUID.randomUUID().toString()).param("date", "2026-12-20"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/stops/suggestions").param("query", "ha"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/trips/{tripId}", UUID.randomUUID())
                        .param("originStopId", UUID.randomUUID().toString())
                        .param("destinationStopId", UUID.randomUUID().toString()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_NOT_FOUND"));
    }

    @Test
    void publicEndpointsIgnoreAStaleToken() throws Exception {
        // The frontend sends its token on every call; an expired or foreign token must not break public search.
        String expired = TestTokens.issue(USER, FixedClockConfig.NOW.minusSeconds(120), TestTokens.ISSUER, "customer");
        String foreign = TestTokens.issue(USER, FixedClockConfig.NOW.plusSeconds(600), "evil", "customer");
        for (String token : new String[] {expired, foreign}) {
            mvc.perform(get("/api/trips/search").header("Authorization", "Bearer " + token)
                            .param("originStopId", UUID.randomUUID().toString())
                            .param("destinationStopId", UUID.randomUUID().toString()).param("date", "2026-12-20"))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/stops/suggestions").header("Authorization", "Bearer " + token).param("query", "ha"))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/trips/{tripId}", UUID.randomUUID()).header("Authorization", "Bearer " + token)
                            .param("originStopId", UUID.randomUUID().toString())
                            .param("destinationStopId", UUID.randomUUID().toString()))
                    .andExpect(status().isNotFound());
        }
    }

    @Test
    void otherEndpointsNeedToken() throws Exception {
        mvc.perform(get("/api/providers/me/application"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void expiredOrForeignIssuerTokenGets401() throws Exception {
        String expired = TestTokens.issue(USER, FixedClockConfig.NOW.minusSeconds(120), TestTokens.ISSUER, "customer");
        mvc.perform(get("/api/providers/me/application").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        String foreign = TestTokens.issue(USER, FixedClockConfig.NOW.plusSeconds(600), "evil", "customer");
        mvc.perform(get("/api/providers/me/application").header("Authorization", "Bearer " + foreign))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void validTokenPassesTheFilterChain() throws Exception {
        // No provider endpoint exists yet in this task: a valid token gets past security and reaches MVC (404).
        mvc.perform(get("/api/providers/me/application").header("Authorization", TestTokens.bearer(USER, "customer")))
                .andExpect(status().isNotFound());
    }
}
