package com.transportation.transport.fleet;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.transport.FixedClockConfig;
import com.transportation.transport.TestcontainersConfiguration;
import com.transportation.transport.support.ProviderFixtures;
import com.transportation.transport.support.TestJwtConfig;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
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

/** Layouts a provider draws: rows x columns, empty cells and own seat names. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
class CustomSeatLayoutTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    ProviderFixtures.Fixture provider;
    UUID standard;

    @BeforeEach
    void setUp() throws Exception {
        provider = ProviderFixtures.approvedProvider(jdbc);
        standard = FleetRequests.seatClass(mvc, provider.bearer(), "Thường");
    }

    static String seat(String code, int row, int col) {
        return "{\"seatCode\":\"%s\",\"row\":%d,\"col\":%d}".formatted(code, row, col);
    }

    /** Every cell of the grid, named A01, A02... */
    static String fullGrid(int rows, int cols) {
        return IntStream.range(0, rows * cols)
                .mapToObj(i -> seat("A%02d".formatted(i + 1), i / cols + 1, i % cols + 1))
                .collect(Collectors.joining(","));
    }

    ResultActions create(String bearer, int rows, int cols, int seatCount, String seats) throws Exception {
        return mvc.perform(post("/api/providers/me/seat-layouts/custom").header("Authorization", bearer)
                .contentType(APPLICATION_JSON).content("""
                        {"name":" Xe 29 chỗ ","rows":%d,"cols":%d,"seatCount":%d,"defaultSeatClassId":"%s","seats":[%s]}"""
                        .formatted(rows, cols, seatCount, standard, seats)));
    }

    ResultActions create(int rows, int cols, int seatCount, String seats) throws Exception {
        return create(provider.bearer(), rows, cols, seatCount, seats);
    }

    ResultActions list() throws Exception {
        return mvc.perform(get("/api/providers/me/seat-layouts").header("Authorization", provider.bearer()));
    }

    static void rejected(ResultActions result, String code, String field) throws Exception {
        result.andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.errors[*].field", Matchers.contains(field)));
    }

    @Test
    void createsSeatsWithGapsAndCustomNames() throws Exception {
        create(2, 3, 4, String.join(",", seat("A04", 2, 2), seat("A01", 1, 1), seat(" VIP   03 ", 2, 1),
                seat("A02", 1, 3)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Xe 29 chỗ"))
                .andExpect(jsonPath("$.seatCount").value(4))
                .andExpect(jsonPath("$.seats[*].seatCode", Matchers.contains("A01", "A02", "VIP 03", "A04")))
                .andExpect(jsonPath("$.seats[*].rowNo", Matchers.contains(1, 1, 2, 2)))
                .andExpect(jsonPath("$.seats[*].colNo", Matchers.contains(1, 3, 1, 2)))
                .andExpect(jsonPath("$.seats[*].deck", Matchers.contains(1, 1, 1, 1)))
                .andExpect(jsonPath("$.seats[0].seatClassName").value("Thường"));
        list().andExpect(jsonPath("$[0].decks").value(1))
                .andExpect(jsonPath("$[0].rows").value(2))
                .andExpect(jsonPath("$[0].cols").value(3));
    }

    @Test
    void seatCountAboveGridIsRejected() throws Exception {
        ResultActions result = create(8, 4, 35, fullGrid(8, 4));
        rejected(result, "SEAT_COUNT_EXCEEDS_GRID", "seatCount");
        result.andExpect(jsonPath("$.maxSeats").value(32));
    }

    @Test
    void seatCountMustMatchTheSeats() throws Exception {
        rejected(create(2, 2, 3, fullGrid(1, 2)), "VALIDATION_ERROR", "seats");
    }

    @Test
    void seatOutsideTheGridIsRejected() throws Exception {
        rejected(create(2, 2, 1, seat("A01", 3, 1)), "VALIDATION_ERROR", "seats[0].row");
        rejected(create(2, 2, 1, seat("A01", 1, 3)), "VALIDATION_ERROR", "seats[0].col");
        rejected(create(2, 2, 1, seat("A01", 0, 1)), "VALIDATION_ERROR", "seats[0].row");
    }

    @Test
    void twoSeatsInOneCellAreRejected() throws Exception {
        rejected(create(2, 2, 2, seat("A01", 1, 1) + "," + seat("A02", 1, 1)), "VALIDATION_ERROR", "seats[1]");
    }

    @Test
    void sameNameIgnoringCaseIsRejected() throws Exception {
        rejected(create(2, 2, 2, seat("vip 1", 1, 1) + "," + seat("VIP  1", 1, 2)), "SEAT_CODE_TAKEN",
                "seats[1].seatCode");
    }

    @Test
    void gridLimits() throws Exception {
        rejected(create(17, 1, 1, seat("A01", 1, 1)), "VALIDATION_ERROR", "rows");
        rejected(create(1, 7, 1, seat("A01", 1, 1)), "VALIDATION_ERROR", "cols");
        create(16, 6, 96, fullGrid(16, 6)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.seatCount").value(96));
    }

    @Test
    void seatClassOfAnotherProviderIsRejected() throws Exception {
        ProviderFixtures.Fixture other = ProviderFixtures.approvedProvider(jdbc);
        rejected(create(other.bearer(), 1, 1, 1, seat("A01", 1, 1)), "SEAT_CLASS_NOT_FOUND", "defaultSeatClassId");
    }

    @Test
    void failedCreationLeavesNoLayout() throws Exception {
        create(8, 4, 35, fullGrid(8, 4)).andExpect(status().isUnprocessableContent());
        list().andExpect(jsonPath("$", Matchers.hasSize(0)));
    }
}
