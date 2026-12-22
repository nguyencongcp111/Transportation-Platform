package com.transportation.transport.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import java.time.Duration;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Plan C6: a deactivated route takes no new trips, but its trips already on sale stay findable. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class InactiveRouteKeepsSellingTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void destinationsOfAnInactiveRouteWithTripsOnSaleAreStillSuggested() throws Exception {
        CatalogFixtures catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        catalog.trip(FixedClockConfig.NOW.plus(Duration.ofDays(1)), "ON_SALE");
        jdbc.update("update route set status = 'INACTIVE' where id = ?", catalog.routeId);
        mvc.perform(get("/api/stops/suggestions").param("query", "").param("originStopId", catalog.stopA.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].stopId", Matchers.hasItems(catalog.stopB.toString(), catalog.stopC.toString())));
    }
}
