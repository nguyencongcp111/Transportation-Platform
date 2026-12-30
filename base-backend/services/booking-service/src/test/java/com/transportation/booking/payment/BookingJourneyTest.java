package com.transportation.booking.payment;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.support.TestTokens;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** The customer's way from the seat map to the ticket, seen only through the API. */
class BookingJourneyTest extends CallbackTestSupport {

    private String seatOnMap(UUID trip, String code) throws Exception {
        String map = mvc.perform(get("/api/trips/{tripId}/seats", trip)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.<List<String>>read(map, "$.seats[?(@.seatCode == '" + code + "')].status").getFirst();
    }

    private ResultActions list(UUID customer, String group) throws Exception {
        return mvc.perform(get("/api/bookings").param("group", group)
                .header("Authorization", TestTokens.bearer(customer, "customer"))).andExpect(status().isOk());
    }

    @Test
    void fromTheSeatMapToTheTicket() throws Exception {
        UUID trip = openTrip();
        assertThat(seatOnMap(trip, "A01")).isEqualTo("AVAILABLE");
        UUID booking = booked(customer, trip, "A01", "B01");
        assertThat(seatOnMap(trip, "A01")).isEqualTo("HELD");

        callback(payment(customer, booking), "FAILED").andExpect(status().isOk());
        view(customer, booking).andExpect(jsonPath("$.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.payment.status").value("FAILED"));
        callback(payment(customer, booking), "SUCCEEDED").andExpect(status().isOk());

        String confirmed = view(customer, booking).andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<String>>read(confirmed, "$.items[*].ticketCode")).hasSize(2)
                .doesNotHaveDuplicates().allMatch(code -> code.matches("VE[2-9A-HJKMNP-Z]{10}"));
        list(customer, "UPCOMING").andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].bookingId").value(booking.toString()))
                .andExpect(jsonPath("$.content[0].status").value("CONFIRMED"));

        assertThat(seatOnMap(trip, "A01")).isEqualTo("SOLD");
        assertThat(seatOnMap(trip, "B01")).isEqualTo("SOLD");
        hold(UUID.randomUUID(), trip, "A01").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SEAT_UNAVAILABLE"));
    }

    @Test
    void anUnpaidBookingGivesItsSeatsBack() throws Exception {
        UUID trip = openTrip();
        UUID unpaid = booked(customer, trip, "A01");
        payment(customer, unpaid);
        endsAt(unpaid, NOW);
        assertThat(seatOnMap(trip, "A01")).isEqualTo("AVAILABLE");
        list(customer, "ENDED").andExpect(jsonPath("$.content[0].bookingId").value(unpaid.toString()))
                .andExpect(jsonPath("$.content[0].status").value("EXPIRED"));

        UUID other = UUID.randomUUID();
        UUID paid = booked(other, trip, "A01");
        callback(payment(other, paid), "SUCCEEDED").andExpect(status().isOk());
        view(other, paid).andExpect(jsonPath("$.status").value("CONFIRMED"));
        view(customer, unpaid).andExpect(jsonPath("$.status").value("EXPIRED"));
    }
}
