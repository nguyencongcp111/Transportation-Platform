package com.transportation.transport.provideraccess;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.ProviderProbeController;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Plan C1: management APIs need the provider role and staff membership of an APPROVED provider. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class,
        ProviderProbeController.class})
class ProviderAccessTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void approvedStaffGetsTheirProvider() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        mvc.perform(get("/test/provider-probe").header("Authorization", p.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.providerId").value(p.providerId().toString()));
    }

    @Test
    void pendingOrSuspendedProviderIsDenied() throws Exception {
        for (String providerStatus : new String[] {"PENDING", "SUSPENDED", "REJECTED"}) {
            ProviderFixtures.Fixture p = ProviderFixtures.withStatus(jdbc, providerStatus);
            mvc.perform(get("/test/provider-probe").header("Authorization", p.bearer()))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("PROVIDER_ACCESS_DENIED"));
        }
    }

    @Test
    void providerRoleWithoutStaffRowIsDenied() throws Exception {
        mvc.perform(get("/test/provider-probe").header("Authorization", TestTokens.bearer(UUID.randomUUID(), "provider")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PROVIDER_ACCESS_DENIED"));
    }

    @Test
    void customerGets403AndAnonymousGets401() throws Exception {
        mvc.perform(get("/test/provider-probe").header("Authorization", TestTokens.bearer(UUID.randomUUID(), "customer")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(get("/test/provider-probe")).andExpect(status().isUnauthorized());
    }
}
