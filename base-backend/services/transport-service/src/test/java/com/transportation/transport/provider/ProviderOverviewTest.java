package com.transportation.transport.provider;

import static com.transportation.transport.FixedClockConfig.NOW;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.ProviderTripFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** The numbers on a provider's home page. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class ProviderOverviewTest {

    static final Instant TOMORROW = NOW.plusSeconds(86_400);
    static final Instant YESTERDAY = NOW.minusSeconds(86_400);

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ResultActions overview(String bearer) throws Exception {
        return mvc.perform(get("/api/providers/me/overview").header("Authorization", bearer))
                .andExpect(status().isOk());
    }

    static void expectTrips(ResultActions result, int onSale, int saleClosed, int draft) throws Exception {
        result.andExpect(jsonPath("$.trips.onSale").value(onSale))
                .andExpect(jsonPath("$.trips.saleClosed").value(saleClosed))
                .andExpect(jsonPath("$.trips.draft").value(draft));
    }

    static void expectUsage(ResultActions result, String what, int active, int total) throws Exception {
        result.andExpect(jsonPath("$." + what + ".active").value(active))
                .andExpect(jsonPath("$." + what + ".total").value(total));
    }

    @Test
    void newProviderHasOnlyZeros() throws Exception {
        ProviderFixtures.Fixture p = ProviderFixtures.approvedProvider(jdbc);
        String name = jdbc.queryForObject("select name from provider where id = ?", String.class, p.providerId());
        ResultActions result = overview(p.bearer())
                .andExpect(jsonPath("$.providerId").value(p.providerId().toString()))
                .andExpect(jsonPath("$.name").value(name))
                .andExpect(jsonPath("$.status").value("APPROVED"));
        expectTrips(result, 0, 0, 0);
        expectUsage(result, "routes", 0, 0);
        expectUsage(result, "vehicles", 0, 0);
    }

    @Test
    void countsOnlyUpcomingTrips() throws Exception {
        ProviderTripFixtures p = new ProviderTripFixtures(jdbc);
        Instant departure = TOMORROW;
        for (String status : new String[] {"ON_SALE", "ON_SALE", "SALE_CLOSED", "DRAFT", "DRAFT", "DRAFT", "CANCELLED"}) {
            p.catalog.trip(departure, status);
            departure = departure.plusSeconds(60);
        }
        p.catalog.trip(YESTERDAY, "ON_SALE");
        p.catalog.trip(YESTERDAY.plusSeconds(60), "DRAFT");
        expectTrips(overview(p.bearer), 2, 1, 3);
    }

    @Test
    void countsActiveRoutesAndVehicles() throws Exception {
        ProviderTripFixtures p = new ProviderTripFixtures(jdbc);
        jdbc.update("insert into route (id, provider_id, name, status, created_at, updated_at)"
                + " values (?, ?, 'Tuyến cũ', 'INACTIVE', now(), now())", UUID.randomUUID(), p.catalog.providerId);
        jdbc.update("update vehicle set status = 'INACTIVE' where id = ?", p.secondVehicle());
        ResultActions result = overview(p.bearer);
        expectUsage(result, "routes", 1, 2);
        expectUsage(result, "vehicles", 1, 2);
    }

    @Test
    void otherProvidersDoNotCount() throws Exception {
        ProviderTripFixtures first = new ProviderTripFixtures(jdbc);
        ProviderTripFixtures second = new ProviderTripFixtures(jdbc);
        first.catalog.trip(TOMORROW, "ON_SALE");
        second.catalog.trip(TOMORROW, "DRAFT");
        second.secondVehicle();
        ResultActions firstResult = overview(first.bearer);
        expectTrips(firstResult, 1, 0, 0);
        expectUsage(firstResult, "vehicles", 1, 1);
        ResultActions secondResult = overview(second.bearer);
        expectTrips(secondResult, 0, 0, 1);
        expectUsage(secondResult, "vehicles", 2, 2);
    }
}
