package com.transportation.booking.inventory;

import static com.transportation.booking.inventory.InventoryRequests.PROVIDER;
import static com.transportation.booking.inventory.InventoryRequests.TOKEN;
import static com.transportation.booking.inventory.InventoryRequests.init;
import static org.hamcrest.Matchers.contains;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.FixedClockConfig;
import com.transportation.booking.TestcontainersConfiguration;
import java.time.Duration;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import({TestcontainersConfiguration.class, FixedClockConfig.class})
class SeatMapTest {

    static final String LOWER = "00000000-0000-0000-0000-0000000000c1";
    static final String UPPER = "00000000-0000-0000-0000-0000000000c2";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    static String seat(String code, int deck, int row, int col, String classId, String className, long price) {
        return """
                {"seatId":"%s","seatCode":"%s","deck":%d,"rowNo":%d,"colNo":%d,
                 "seatClassId":"%s","seatClassName":"%s","price":%d}"""
                .formatted(UUID.randomUUID(), code, deck, row, col, classId, className, price);
    }

    /** Sent out of layout order on purpose: B01 (deck 2) first, then A02 before A01. */
    UUID openTrip(Duration fromNow) throws Exception {
        UUID tripId = UUID.randomUUID();
        String seats = String.join(",",
                seat("B01", 2, 1, 1, UPPER, "Giường nằm tầng trên", 350_000),
                seat("A02", 1, 1, 2, LOWER, "Giường nằm tầng dưới", 200_000),
                seat("A01", 1, 1, 1, LOWER, "Giường nằm tầng dưới", 200_000));
        mvc.perform(put("/internal/trips/{tripId}/inventory", tripId).header("X-Internal-Token", TOKEN)
                        .contentType(APPLICATION_JSON)
                        .content(init(FixedClockConfig.NOW.plus(fromNow).toString(), seats, true)))
                .andExpect(status().isCreated());
        return tripId;
    }

    ResultActions seatMap(Object tripId) throws Exception {
        return mvc.perform(get("/api/trips/{tripId}/seats", tripId));
    }

    static String seatField(String code, String field) {
        return "$.seats[?(@.seatCode=='" + code + "')]." + field;
    }

    @Test
    void returnsSeatsInLayoutOrderWithPriceAndClass() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1));
        seatMap(trip)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tripId").value(trip.toString()))
                .andExpect(jsonPath("$.inventoryStatus").value("OPEN"))
                .andExpect(jsonPath("$.onSale").value(true))
                .andExpect(jsonPath("$.maxSeatsPerBooking").value(5))
                .andExpect(jsonPath("$.seats[*].seatCode", contains("A01", "A02", "B01")))
                .andExpect(jsonPath("$.seats[2].deck").value(2))
                .andExpect(jsonPath("$.seats[2].rowNo").value(1))
                .andExpect(jsonPath("$.seats[2].colNo").value(1))
                .andExpect(jsonPath("$.seats[2].seatClassId").value(UPPER))
                .andExpect(jsonPath("$.seats[2].seatClassName").value("Giường nằm tầng trên"))
                .andExpect(jsonPath("$.seats[2].price").value(350_000))
                .andExpect(jsonPath("$.seats[1].colNo").value(2))
                .andExpect(jsonPath("$.seats[0].tripSeatId").isNotEmpty())
                .andExpect(jsonPath("$.seats[*].status", contains("AVAILABLE", "AVAILABLE", "AVAILABLE")));
    }

    @Test
    void showsHeldAndSoldSeats() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1));
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "ACTIVE", "A01");
        SeatHolds.sell(jdbc, trip, "A02");
        seatMap(trip)
                .andExpect(jsonPath(seatField("A01", "status")).value("HELD"))
                .andExpect(jsonPath(seatField("A02", "status")).value("SOLD"))
                .andExpect(jsonPath(seatField("B01", "status")).value("AVAILABLE"));
    }

    @Test
    void expiredOrReleasedHoldShowsAvailable() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1));
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW, "ACTIVE", "A01");
        SeatHolds.hold(jdbc, trip, FixedClockConfig.NOW.plusSeconds(60), "RELEASED", "A02");
        seatMap(trip)
                .andExpect(jsonPath(seatField("A01", "status")).value("AVAILABLE"))
                .andExpect(jsonPath(seatField("A02", "status")).value("AVAILABLE"));
    }

    @Test
    void closedSaleStillShowsMapButNotOnSale() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1));
        mvc.perform(patch("/internal/trips/{tripId}/inventory/sale-state", trip).header("X-Internal-Token", TOKEN)
                        .contentType(APPLICATION_JSON)
                        .content("{\"providerId\":\"%s\",\"status\":\"SALE_CLOSED\"}".formatted(PROVIDER)))
                .andExpect(status().isOk());
        seatMap(trip)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inventoryStatus").value("SALE_CLOSED"))
                .andExpect(jsonPath("$.onSale").value(false))
                .andExpect(jsonPath("$.seats.length()").value(3));
    }

    @Test
    void insideSaleCutoffIsNotOnSale() throws Exception {
        UUID trip = openTrip(Duration.ofMinutes(29));
        seatMap(trip)
                .andExpect(jsonPath("$.inventoryStatus").value("OPEN"))
                .andExpect(jsonPath("$.onSale").value(false));
    }

    @Test
    void unknownTripIsNotFound() throws Exception {
        seatMap(UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_NOT_FOUND"));
    }

    @Test
    void malformedTripIdIsBadRequest() throws Exception {
        seatMap("abc").andExpect(status().isBadRequest());
    }

    @Test
    void isPublicAndNotCached() throws Exception {
        UUID trip = openTrip(Duration.ofDays(1));
        seatMap(trip)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"));
    }
}
