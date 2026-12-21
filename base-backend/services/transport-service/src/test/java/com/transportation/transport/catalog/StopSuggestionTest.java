package com.transportation.transport.catalog;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
@Transactional
class StopSuggestionTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    CatalogFixtures catalog;

    @BeforeEach
    void setUp() {
        catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        catalog.trip(Instant.parse("2026-12-17T01:00:00Z"), "ON_SALE");
    }

    @Test
    void matchesWithoutDiacritics() throws Exception {
        mvc.perform(get("/api/stops/suggestions").param("query", "my dinh"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].stopId", hasItem(catalog.stopA.toString())));
        mvc.perform(get("/api/stops/suggestions").param("query", "ĐÌNH"))
                .andExpect(jsonPath("$[*].stopId", hasItem(catalog.stopA.toString())));
    }

    @Test
    void limitsDestinationsToReachableStops() throws Exception {
        mvc.perform(get("/api/stops/suggestions").param("query", "").param("originStopId", catalog.stopA.toString()))
                .andExpect(jsonPath("$[*].stopId", containsInAnyOrder(catalog.stopB.toString(), catalog.stopC.toString())));
        mvc.perform(get("/api/stops/suggestions").param("query", "").param("originStopId", catalog.stopC.toString()))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void likeWildcardsAreLiteral() throws Exception {
        mvc.perform(get("/api/stops/suggestions").param("query", "%")).andExpect(jsonPath("$.length()").value(0));
    }
}
