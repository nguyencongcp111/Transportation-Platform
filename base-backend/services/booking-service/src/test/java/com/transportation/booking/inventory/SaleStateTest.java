package com.transportation.booking.inventory;

import static com.transportation.booking.inventory.InventoryRequests.TOKEN;
import static com.transportation.booking.inventory.InventoryRequests.init;
import static com.transportation.booking.inventory.InventoryRequests.threeSeats;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.TestcontainersConfiguration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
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

/** A provider closes and reopens the sale of a trip (design §6.2, §8.1, §11.2). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
class SaleStateTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    UUID tripId;
    UUID providerId;

    @BeforeEach
    void openTrip() throws Exception {
        tripId = UUID.randomUUID();
        String departure = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS).toString();
        mvc.perform(put("/internal/trips/{tripId}/inventory", tripId).header("X-Internal-Token", TOKEN)
                .contentType(APPLICATION_JSON).content(init(departure, threeSeats(250_000), true)))
                .andExpect(status().isCreated());
        providerId = jdbc.queryForObject("select provider_id from trip_inventory where trip_id = ?", UUID.class, tripId);
    }

    ResultActions change(UUID trip, UUID provider, String state) throws Exception {
        return mvc.perform(patch("/internal/trips/{tripId}/inventory/sale-state", trip)
                .header("X-Internal-Token", TOKEN).contentType(APPLICATION_JSON)
                .content("{\"providerId\":\"%s\",\"status\":\"%s\"}".formatted(provider, state)));
    }

    String storedStatus() {
        return jdbc.queryForObject("select status from trip_inventory where trip_id = ?", String.class, tripId);
    }

    void expectAvailability(String state, int seats) throws Exception {
        mvc.perform(post("/internal/inventory/availability/batch").header("X-Internal-Token", TOKEN)
                        .contentType(APPLICATION_JSON).content("{\"tripIds\":[\"%s\"]}".formatted(tripId)))
                .andExpect(jsonPath("$.items[0].inventoryStatus").value(state))
                .andExpect(jsonPath("$.items[0].availableSeats").value(seats));
    }

    @Test
    void closeThenReopen() throws Exception {
        change(tripId, providerId, "SALE_CLOSED").andExpect(status().isOk())
                .andExpect(jsonPath("$.tripId").value(tripId.toString()))
                .andExpect(jsonPath("$.status").value("SALE_CLOSED"));
        expectAvailability("SALE_CLOSED", 0);
        change(tripId, providerId, "OPEN").andExpect(status().isOk());
        expectAvailability("OPEN", 3);
    }

    @Test
    void repeatedRequestIsIdempotent() throws Exception {
        change(tripId, providerId, "SALE_CLOSED").andExpect(status().isOk());
        change(tripId, providerId, "SALE_CLOSED").andExpect(status().isOk());
        assertThat(storedStatus()).isEqualTo("SALE_CLOSED");
    }

    @Test
    void cancelledInventoryNeverReopens() throws Exception {
        jdbc.update("update trip_inventory set status = 'CANCELLED' where trip_id = ?", tripId);
        change(tripId, providerId, "OPEN").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_CANCELLED"));
        assertThat(storedStatus()).isEqualTo("CANCELLED");
    }

    @Test
    void otherProviderIsRejected() throws Exception {
        change(tripId, UUID.randomUUID(), "SALE_CLOSED").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INVENTORY_PROVIDER_MISMATCH"));
        assertThat(storedStatus()).isEqualTo("OPEN");
    }

    @Test
    void unknownTripReturns404() throws Exception {
        change(UUID.randomUUID(), providerId, "OPEN").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("TRIP_INVENTORY_NOT_FOUND"));
    }

    @Test
    void missingTokenReturns401() throws Exception {
        mvc.perform(patch("/internal/trips/{tripId}/inventory/sale-state", tripId).contentType(APPLICATION_JSON)
                        .content("{\"providerId\":\"%s\",\"status\":\"SALE_CLOSED\"}".formatted(providerId)))
                .andExpect(status().isUnauthorized());
        assertThat(storedStatus()).isEqualTo("OPEN");
    }
}
