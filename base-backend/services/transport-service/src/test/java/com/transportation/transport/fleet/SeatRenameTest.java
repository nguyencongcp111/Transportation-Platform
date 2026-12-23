package com.transportation.transport.fleet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.CatalogFixtures;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.List;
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
import org.springframework.test.web.servlet.ResultActions;

/** A provider renames one seat; names stay unique and are locked while a trip is on sale (C5). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class SeatRenameTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderFixtures.Fixture provider;
    UUID standard;
    UUID layout;

    @BeforeEach
    void setUp() throws Exception {
        provider = ProviderFixtures.approvedProvider(jdbc);
        standard = FleetRequests.seatClass(mvc, provider.bearer(), "Thường");
        layout = FleetRequests.layout(mvc, provider.bearer(), "LIMOUSINE_9", standard);
    }

    ResultActions rename(String bearer, String from, String to) throws Exception {
        return mvc.perform(put("/api/providers/me/seat-layouts/{id}/seat-name", layout).header("Authorization", bearer)
                .contentType(APPLICATION_JSON)
                .content("{\"seatCode\":\"%s\",\"newSeatCode\":\"%s\"}".formatted(from, to)));
    }

    List<UUID> seatIds(String code) {
        return jdbc.queryForList("select id from seat where layout_id = ? and seat_code = ?", UUID.class, layout, code);
    }

    static void rejected(ResultActions result, String code, String field) throws Exception {
        result.andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.errors[*].field", Matchers.contains(field)));
    }

    @Test
    void renamesOneSeat() throws Exception {
        List<UUID> before = seatIds("L05");
        rename(provider.bearer(), "L05", " VIP  05 ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seats[*].seatCode",
                        Matchers.contains("L01", "L02", "L03", "L04", "VIP 05", "L06", "L07", "L08", "L09")));
        assertThat(seatIds("VIP 05")).hasSize(1).isEqualTo(before);
    }

    @Test
    void nameUsedByAnotherSeatIsRejected() throws Exception {
        rejected(rename(provider.bearer(), "L05", "l06"), "SEAT_CODE_TAKEN", "newSeatCode");
        assertThat(seatIds("L05")).hasSize(1);
    }

    @Test
    void changingOnlyTheCaseIsAllowed() throws Exception {
        rename(provider.bearer(), "L05", "l05").andExpect(status().isOk())
                .andExpect(jsonPath("$.seats[4].seatCode").value("l05"));
    }

    @Test
    void unknownSeat() throws Exception {
        rejected(rename(provider.bearer(), "Z99", "VIP 1"), "SEAT_NOT_FOUND", "seatCode");
    }

    @Test
    void invalidName() throws Exception {
        rejected(rename(provider.bearer(), "L05", "A,1"), "VALIDATION_ERROR", "newSeatCode");
    }

    @Test
    void layoutOnSaleIsLocked() throws Exception {
        CatalogFixtures catalog = new CatalogFixtures(jdbc).create("APPROVED", true);
        jdbc.update("update vehicle set layout_id = ? where id = ?", layout, catalog.vehicleId);
        catalog.trip(FixedClockConfig.NOW.plusSeconds(86_400), "ON_SALE");
        rename(provider.bearer(), "L05", "VIP 05").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_IN_USE"));
        assertThat(seatIds("L05")).hasSize(1);
    }

    @Test
    void layoutOfAnotherProvider() throws Exception {
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        rename(other.bearer(), "L05", "VIP 05").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("SEAT_LAYOUT_NOT_FOUND"));
    }
}
