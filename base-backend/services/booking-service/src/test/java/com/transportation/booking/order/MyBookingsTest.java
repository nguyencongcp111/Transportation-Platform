package com.transportation.booking.order;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.payment.CallbackTestSupport;
import com.transportation.booking.support.TestTokens;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class MyBookingsTest extends CallbackTestSupport {

    private ResultActions list(UUID customer, String query) throws Exception {
        return mvc.perform(get("/api/bookings" + query)
                .header("Authorization", TestTokens.bearer(customer, "customer")));
    }

    private List<UUID> ids(String query) throws Exception {
        List<String> ids = JsonPath.read(list(customer, query).andExpect(status().isOk()).andReturn().getResponse()
                .getContentAsString(), "$.content[*].bookingId");
        return ids.stream().map(UUID::fromString).toList();
    }

    private UUID confirmed(Duration departsIn, String... codes) throws Exception {
        UUID booking = booked(customer, openTrip(departsIn), codes);
        callback(payment(customer, booking), "SUCCEEDED").andExpect(status().isOk());
        return booking;
    }

    private void times(UUID booking, Instant pickup, Instant dropoff) {
        jdbc.update("update booking set departure_time = ?, pickup_time = ?, dropoff_time = ? where id = ?",
                Timestamp.from(pickup), Timestamp.from(pickup), Timestamp.from(dropoff), booking);
    }

    @Test
    void unpaidComesFirstThenTheNextTrip() throws Exception {
        UUID later = confirmed(Duration.ofDays(3), "A01");
        UUID tomorrow = confirmed(Duration.ofDays(1), "A01");
        UUID unpaid = booked(customer, openTrip(Duration.ofDays(5)), "A01");
        assertThat(ids("?group=UPCOMING")).containsExactly(unpaid, tomorrow, later);
        assertThat(ids("?group=PAST")).isEmpty();
        assertThat(ids("?group=ENDED")).isEmpty();
    }

    @Test
    void aTripUnderWayIsStillUpcoming() throws Exception {
        UUID booking = confirmed(Duration.ofDays(1), "A01");
        times(booking, NOW.minusSeconds(7200), NOW.plusSeconds(60));
        assertThat(ids("?group=UPCOMING")).containsExactly(booking);
        assertThat(ids("?group=PAST")).isEmpty();
        times(booking, NOW.minusSeconds(7200), NOW);
        assertThat(ids("?group=UPCOMING")).isEmpty();
        assertThat(ids("?group=PAST")).containsExactly(booking);
    }

    @Test
    void theLatestTripLeadsThePast() throws Exception {
        UUID lastYear = confirmed(Duration.ofDays(1), "A01");
        times(lastYear, NOW.minus(Duration.ofDays(365)), NOW.minus(Duration.ofDays(364)));
        UUID yesterday = confirmed(Duration.ofDays(1), "A01");
        times(yesterday, NOW.minus(Duration.ofDays(1)), NOW.minusSeconds(3600));
        assertThat(ids("?group=PAST")).containsExactly(yesterday, lastYear);
    }

    @Test
    void anOverdueBookingIsOnlyAmongTheEnded() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        endsAt(booking, NOW);
        assertThat(bookingStatus(booking)).as("the job has not run").isEqualTo("PENDING_PAYMENT");
        list(customer, "?group=ENDED").andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].bookingId").value(booking.toString()))
                .andExpect(jsonPath("$.content[0].status").value("EXPIRED"));
        assertThat(ids("?group=UPCOMING")).isEmpty();
        assertThat(ids("?group=PAST")).isEmpty();
    }

    @Test
    void showsWhatTheListNeeds() throws Exception {
        UUID booking = booked(customer, openTrip(), "B01", "A02", "A01");
        list(customer, "?group=UPCOMING").andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.first").value(true)).andExpect(jsonPath("$.last").value(true))
                .andExpect(jsonPath("$.content[0].bookingId").value(booking.toString()))
                .andExpect(jsonPath("$.content[0].bookingCode").isNotEmpty())
                .andExpect(jsonPath("$.content[0].status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.content[0].pickup.name").value("Bến xe Mỹ Đình"))
                .andExpect(jsonPath("$.content[0].pickup.time").value(NOW.plus(Duration.ofDays(1)).toString()))
                .andExpect(jsonPath("$.content[0].dropoff.name").value("Bến xe Niệm Nghĩa"))
                .andExpect(result -> assertThat(JsonPath.<List<String>>read(
                        result.getResponse().getContentAsString(), "$.content[0].seatCodes"))
                        .containsExactly("A01", "A02", "B01"))
                .andExpect(jsonPath("$.content[0].totalAmount").value(750_000))
                .andExpect(jsonPath("$.content[0].createdAt").value(NOW.toString()))
                .andExpect(jsonPath("$.content[0].refund").isEmpty());
    }

    @Test
    void showsTheRefundOfABooking() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        endsAt(booking, NOW);
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        list(customer, "?group=ENDED").andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].refund.status").value("PENDING"))
                .andExpect(jsonPath("$.content[0].refund.reason").value("LATE_PAYMENT"))
                .andExpect(jsonPath("$.content[0].refund.amount").value(200_000));
    }

    @Test
    void onlyMyOwnBookings() throws Exception {
        booked(customer, openTrip(), "A01");
        list(UUID.randomUUID(), "?group=UPCOMING").andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isEmpty()).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/bookings?group=UPCOMING")
                .header("Authorization", TestTokens.bearer(customer, "provider"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/bookings?group=UPCOMING")).andExpect(status().isUnauthorized());
    }

    @Test
    void pagesDoNotOverlap() throws Exception {
        List<UUID> all = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            all.add(booked(customer, openTrip(), "A01")); // same pickup time each
        }
        List<UUID> seen = new ArrayList<>(ids("?group=UPCOMING&size=2"));
        assertThat(seen).hasSize(2);
        seen.addAll(ids("?group=UPCOMING&size=2&page=1"));
        assertThat(seen).containsExactlyInAnyOrderElementsOf(all);
        list(customer, "?group=UPCOMING&size=2").andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.last").value(false));
        list(customer, "?group=UPCOMING&size=2&page=1").andExpect(jsonPath("$.first").value(false))
                .andExpect(jsonPath("$.last").value(true));
        list(customer, "?group=UPCOMING&size=50&page=2147483647").andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isEmpty()).andExpect(jsonPath("$.last").value(true));
    }

    @Test
    void refusesBadParameters() throws Exception {
        list(customer, "").andExpect(status().isBadRequest());
        list(customer, "?group=ABC").andExpect(status().isBadRequest());
        for (String bad : List.of("page=-1", "size=0", "size=51")) {
            list(customer, "?group=UPCOMING&" + bad).andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        }
    }
}
