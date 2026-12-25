package com.transportation.transport.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.Race;
import com.transportation.transport.support.TestJwtConfig;
import com.transportation.transport.support.TestTokens;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** First submissions sent at the same moment, e.g. from a double click. Not transactional: each thread needs its own. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class ProviderSubmitRaceTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    Callable<ResultActions> submit(UUID user, String taxCode) {
        return () -> mvc.perform(put("/api/providers/me/application")
                .header("Authorization", TestTokens.bearer(user, "customer"))
                .contentType(APPLICATION_JSON).content(ProviderRequests.application("Nhà xe", taxCode)));
    }

    @RepeatedTest(5)
    void sameUserSubmittingTwiceKeepsOneApplication() throws Exception {
        UUID user = UUID.randomUUID();
        String taxCode = ProviderRequests.taxCode();
        assertThat(Race.statuses(List.of(submit(user, taxCode), submit(user, taxCode))))
                .containsExactlyInAnyOrder(201, 200);
        assertThat(jdbc.queryForObject("select count(*) from provider where applicant_user_id = ?", Integer.class,
                user)).isEqualTo(1);
    }

    @RepeatedTest(5)
    void twoUsersWithOneTaxCodeStillConflict() throws Exception {
        String taxCode = ProviderRequests.taxCode();
        assertThat(Race.statuses(List.of(submit(UUID.randomUUID(), taxCode), submit(UUID.randomUUID(), taxCode))))
                .containsExactlyInAnyOrder(201, 409);
    }
}
