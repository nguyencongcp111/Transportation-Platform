package com.transportation.booking.hold;

import static com.transportation.booking.inventory.InventoryRequests.TOKEN;
import static com.transportation.booking.inventory.InventoryRequests.init;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.FixedClockConfig;
import com.transportation.booking.TestcontainersConfiguration;
import com.transportation.booking.support.StubGateway;
import com.transportation.booking.support.TestJwtConfig;
import com.transportation.booking.support.TestTokens;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** An opened trip with A01–A06 (deck 1, 200.000) and B01 (deck 2, 350.000), and calls to the hold API. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class, TestJwtConfig.class})
public abstract class HoldTestSupport {

    /** One for all tests, declared here so that they share one application context. */
    protected static final StubGateway GATEWAY = new StubGateway();

    @DynamicPropertySource
    static void paymentGateway(DynamicPropertyRegistry registry) {
        registry.add("booking.payment.gateway-url", GATEWAY::url);
    }

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JdbcTemplate jdbc;

    protected UUID openTrip() throws Exception {
        return openTrip(Duration.ofDays(1));
    }

    protected UUID openTrip(Duration fromNow) throws Exception {
        UUID tripId = UUID.randomUUID();
        String lower = IntStream.rangeClosed(1, 6)
                .mapToObj(i -> seat("A0" + i, 1, (i + 1) / 2, 2 - i % 2, "Tầng dưới", 200_000))
                .collect(Collectors.joining(","));
        String seats = lower + "," + seat("B01", 2, 1, 1, "Tầng trên", 350_000);
        mvc.perform(put("/internal/trips/{tripId}/inventory", tripId).header("X-Internal-Token", TOKEN)
                        .contentType(APPLICATION_JSON)
                        .content(init(FixedClockConfig.NOW.plus(fromNow).toString(), seats, true)))
                .andExpect(status().isCreated());
        return tripId;
    }

    private static String seat(String code, int deck, int row, int col, String className, long price) {
        return """
                {"seatId":"%s","seatCode":"%s","deck":%d,"rowNo":%d,"colNo":%d,
                 "seatClassId":"00000000-0000-0000-0000-0000000000c%d","seatClassName":"%s","price":%d}"""
                .formatted(UUID.randomUUID(), code, deck, row, col, deck, className, price);
    }

    protected UUID seatId(UUID tripId, String code) {
        return jdbc.queryForObject("select id from trip_seat where trip_id = ? and seat_code = ?", UUID.class,
                tripId, code);
    }

    protected List<UUID> seatIds(UUID tripId, String... codes) {
        return Arrays.stream(codes).map(code -> seatId(tripId, code)).toList();
    }

    protected ResultActions hold(UUID customer, UUID tripId, String... codes) throws Exception {
        return holdIds(customer, tripId, seatIds(tripId, codes));
    }

    protected ResultActions holdIds(UUID customer, UUID tripId, List<UUID> seatIds) throws Exception {
        String ids = seatIds.stream().map(id -> "\"" + id + "\"").collect(Collectors.joining(","));
        return mvc.perform(post("/api/holds").header("Authorization", TestTokens.bearer(customer, "customer"))
                .contentType(APPLICATION_JSON)
                .content("{\"tripId\":\"%s\",\"tripSeatIds\":[%s]}".formatted(tripId, ids)));
    }

    /** Holds the seats and returns the new hold's id. */
    protected UUID held(UUID customer, UUID tripId, String... codes) throws Exception {
        String body = hold(customer, tripId, codes).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.holdId"));
    }

    protected ResultActions current(UUID customer, UUID tripId) throws Exception {
        return mvc.perform(get("/api/holds/current").param("tripId", tripId.toString())
                .header("Authorization", TestTokens.bearer(customer, "customer")));
    }

    protected ResultActions release(UUID customer, UUID holdId) throws Exception {
        return mvc.perform(delete("/api/holds/{holdId}", holdId)
                .header("Authorization", TestTokens.bearer(customer, "customer")));
    }

    protected ResultActions releaseSeats(UUID customer, UUID holdId, List<UUID> seatIds) throws Exception {
        return mvc.perform(delete("/api/holds/{holdId}/seats", holdId)
                .param("tripSeatId", seatIds.stream().map(UUID::toString).toArray(String[]::new))
                .header("Authorization", TestTokens.bearer(customer, "customer")));
    }

    protected String seatStatus(UUID tripId, String code) {
        return jdbc.queryForObject("select status from trip_seat where trip_id = ? and seat_code = ?", String.class,
                tripId, code);
    }

    protected UUID seatHold(UUID tripId, String code) {
        return jdbc.queryForObject("select inventory_hold_id from trip_seat where trip_id = ? and seat_code = ?",
                UUID.class, tripId, code);
    }

    protected String holdStatus(UUID holdId) {
        return jdbc.queryForObject("select status from inventory_hold where id = ?", String.class, holdId);
    }

    protected int activeHolds(UUID customer, UUID tripId) {
        return jdbc.queryForObject("select count(*) from inventory_hold where user_id = ? and trip_id = ?"
                + " and status = 'ACTIVE'", Integer.class, customer, tripId);
    }
}
