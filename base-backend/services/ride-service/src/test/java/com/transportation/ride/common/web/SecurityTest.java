package com.transportation.ride.common.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.ride.FixedClockConfig;
import com.transportation.ride.TestcontainersConfiguration;
import com.transportation.ride.support.SecuredProbeController;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class, SecuredProbeController.class})
class SecurityTest {

    static final UUID USER = UUID.fromString("00000000-0000-0000-0000-0000000000c1");

    @Autowired
    MockMvc mvc;

    @Test
    void noTokenReturns401Problem() throws Exception {
        mvc.perform(get("/test/secured"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void validTokenIsAccepted() throws Exception {
        mvc.perform(get("/test/secured").header("Authorization", TestTokens.bearer(USER, "driver")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(USER.toString()));
    }

    @Test
    void expiredTokenReturns401() throws Exception {
        String token = TestTokens.issue(USER, FixedClockConfig.NOW.minusSeconds(120), TestTokens.ISSUER, "driver");
        mvc.perform(get("/test/secured").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void wrongIssuerReturns401() throws Exception {
        String token = TestTokens.issue(USER, FixedClockConfig.NOW.plusSeconds(600), "other", "driver");
        mvc.perform(get("/test/secured").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void missingRoleReturns403Problem() throws Exception {
        mvc.perform(get("/test/secured/admin").header("Authorization", TestTokens.bearer(USER, "customer")))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith("application/problem+json"))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get("/test/secured/admin").header("Authorization", TestTokens.bearer(USER, "admin")))
                .andExpect(status().isOk());
    }
}
