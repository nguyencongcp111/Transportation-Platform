package com.transportation.transport.fleet;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.UUID;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Task 17: seat layouts built from a template (C10), locked while a trip using them is on sale (C5). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class SeatLayoutTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderFixtures.Fixture provider;
    UUID standard;
    UUID vip;

    @BeforeEach
    void setUp() throws Exception {
        provider = ProviderFixtures.approvedProvider(jdbc);
        standard = FleetRequests.seatClass(mvc, provider.bearer(), "Thường");
        vip = FleetRequests.seatClass(mvc, provider.bearer(), "VIP");
    }

    @Test
    void templatesAreListed() throws Exception {
        mvc.perform(get("/api/providers/me/seat-layout-templates").header("Authorization", provider.bearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].code", Matchers.contains("LIMOUSINE_9", "SEATER_28", "SLEEPER_36")))
                .andExpect(jsonPath("$[*].seatCount", Matchers.contains(9, 28, 36)))
                .andExpect(jsonPath("$[2].decks").value(2));
    }

    @Test
    void createFromSleeperTemplateWithDeckClasses() throws Exception {
        mvc.perform(post("/api/providers/me/seat-layouts").header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("""
                                {"name":"Giường nằm 2 tầng","templateCode":"SLEEPER_36","defaultSeatClassId":"%s",
                                 "deckSeatClassIds":{"2":"%s"}}""".formatted(standard, vip)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.seatCount").value(36))
                .andExpect(jsonPath("$.inUse").value(false))
                .andExpect(jsonPath("$.seats[0].seatCode").value("A01"))
                .andExpect(jsonPath("$.seats[0].seatClassId").value(standard.toString()))
                .andExpect(jsonPath("$.seats[18].seatCode").value("B01"))
                .andExpect(jsonPath("$.seats[18].seatClassName").value("VIP"));
        mvc.perform(get("/api/providers/me/seat-layouts").header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$[0].seatCount").value(36))
                .andExpect(jsonPath("$[0].decks").value(2))
                .andExpect(jsonPath("$[0].rows").value(6))
                .andExpect(jsonPath("$[0].cols").value(3))
                .andExpect(jsonPath("$[0].seatClassNames", Matchers.containsInAnyOrder("Thường", "VIP")));
    }

    @Test
    void seatClassOfAnotherProviderIsRejected() throws Exception {
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        mvc.perform(post("/api/providers/me/seat-layouts").header("Authorization", other.bearer())
                        .contentType(APPLICATION_JSON).content(
                                "{\"name\":\"X\",\"templateCode\":\"LIMOUSINE_9\",\"defaultSeatClassId\":\"%s\"}"
                                        .formatted(standard)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SEAT_CLASS_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("defaultSeatClassId"));
    }

    @Test
    void reassignSeats() throws Exception {
        UUID layout = FleetRequests.layout(mvc, provider.bearer(), "LIMOUSINE_9", standard);
        mvc.perform(put("/api/providers/me/seat-layouts/{id}/seat-classes", layout).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content(
                                "{\"assignments\":[{\"seatCode\":\"L01\",\"seatClassId\":\"%s\"}]}".formatted(vip)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seats[0].seatClassName").value("VIP"))
                .andExpect(jsonPath("$.seats[1].seatClassName").value("Thường"));
    }

    @Test
    void unknownSeatCodeIsRejected() throws Exception {
        UUID layout = FleetRequests.layout(mvc, provider.bearer(), "LIMOUSINE_9", standard);
        mvc.perform(put("/api/providers/me/seat-layouts/{id}/seat-classes", layout).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("""
                                {"assignments":[{"seatCode":"L01","seatClassId":"%s"},{"seatCode":"Z99","seatClassId":"%s"}]}"""
                                .formatted(vip, vip)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("SEAT_NOT_FOUND"))
                .andExpect(jsonPath("$.errors[0].field").value("assignments[1].seatCode"));
        mvc.perform(get("/api/providers/me/seat-layouts/{id}", layout).header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$.seats[0].seatClassName").value("Thường"));
    }

    @Test
    void layoutUsedByTripOnSaleIsLocked() throws Exception {
        UUID layout = FleetRequests.layout(mvc, provider.bearer(), "LIMOUSINE_9", standard);
        CatalogFixtures catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        jdbc.update("update vehicle set layout_id = ? where id = ?", layout, catalog.vehicleId);
        catalog.trip(FixedClockConfig.NOW.plusSeconds(86_400), "ON_SALE");
        mvc.perform(get("/api/providers/me/seat-layouts/{id}", layout).header("Authorization", provider.bearer()))
                .andExpect(jsonPath("$.inUse").value(true));
        mvc.perform(put("/api/providers/me/seat-layouts/{id}/seat-classes", layout).header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content(
                                "{\"assignments\":[{\"seatCode\":\"L01\",\"seatClassId\":\"%s\"}]}".formatted(vip)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_IN_USE"));
    }

    @Test
    void otherProviderCannotReadLayout() throws Exception {
        UUID layout = FleetRequests.layout(mvc, provider.bearer(), "SEATER_28", standard);
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        mvc.perform(get("/api/providers/me/seat-layouts/{id}", layout).header("Authorization", other.bearer()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_NOT_FOUND"));
        String body = mvc.perform(get("/api/providers/me/seat-layouts").header("Authorization", other.bearer()))
                .andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(JsonPath.<java.util.List<Object>>read(body, "$")).isEmpty();
    }

    @Test
    void deckWithoutASeatClassIsRejected() throws Exception {
        mvc.perform(post("/api/providers/me/seat-layouts").header("Authorization", provider.bearer())
                        .contentType(APPLICATION_JSON).content("""
                                {"name":"X","templateCode":"SLEEPER_36","defaultSeatClassId":"%s",
                                 "deckSeatClassIds":{"2":null}}""".formatted(standard)))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
