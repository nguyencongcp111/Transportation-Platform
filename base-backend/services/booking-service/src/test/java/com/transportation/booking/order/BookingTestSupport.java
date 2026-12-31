package com.transportation.booking.order;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.hold.HoldTestSupport;
import com.transportation.booking.support.TestTokens;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.test.web.servlet.ResultActions;

/** Calls to the booking API, on top of the hold helpers. */
public abstract class BookingTestSupport extends HoldTestSupport {

    protected static final String PICKUP = "00000000-0000-0000-0000-0000000000e1";
    protected static final String DROPOFF = "00000000-0000-0000-0000-0000000000e2";

    protected static String passenger(UUID tripSeatId, String fullName, String phone) {
        return "{\"tripSeatId\":\"%s\",\"fullName\":\"%s\"%s}".formatted(tripSeatId, fullName,
                phone == null ? "" : ",\"phone\":\"" + phone + "\"");
    }

    protected static String body(UUID holdId, String pickup, String dropoff, String... passengers) {
        return "{\"holdId\":\"%s\",\"pickupStopId\":\"%s\",\"dropoffStopId\":\"%s\",\"passengers\":[%s]}"
                .formatted(holdId, pickup, dropoff, String.join(",", passengers));
    }

    protected ResultActions send(UUID customer, String key, String body) throws Exception {
        var request = post("/api/bookings").header("Authorization", TestTokens.bearer(customer, "customer"))
                .contentType(APPLICATION_JSON).content(body);
        if (key != null) {
            request.header("Idempotency-Key", key);
        }
        return mvc.perform(request);
    }

    /** One valid passenger per seat; only the first gives a phone number. */
    protected ResultActions create(UUID customer, UUID tripId, UUID holdId, UUID key, String... codes)
            throws Exception {
        List<String> passengers = new ArrayList<>();
        for (UUID seat : seatIds(tripId, codes)) {
            passengers.add(passenger(seat, "Khách " + (passengers.size() + 1),
                    passengers.isEmpty() ? "0901234567" : null));
        }
        return send(customer, key.toString(), body(holdId, PICKUP, DROPOFF, passengers.toArray(String[]::new)));
    }

    /** Holds the seats, books them and returns the booking's id. */
    protected UUID booked(UUID customer, UUID tripId, String... codes) throws Exception {
        return id(create(customer, tripId, held(customer, tripId, codes), UUID.randomUUID(), codes)
                .andExpect(status().isCreated()));
    }

    protected static UUID id(ResultActions booking) throws Exception {
        return UUID.fromString(JsonPath.read(booking.andReturn().getResponse().getContentAsString(), "$.bookingId"));
    }

    protected ResultActions view(UUID customer, UUID bookingId) throws Exception {
        return mvc.perform(get("/api/bookings/{id}", bookingId)
                .header("Authorization", TestTokens.bearer(customer, "customer")));
    }

    protected String bookingStatus(UUID bookingId) {
        return jdbc.queryForObject("select status from booking where id = ?", String.class, bookingId);
    }

    protected UUID holdOf(UUID bookingId) {
        return jdbc.queryForObject("select inventory_hold_id from booking where id = ?", UUID.class, bookingId);
    }

    /** Moves the deadline of the booking and of its hold, as if time had passed. */
    protected void endsAt(UUID bookingId, Instant deadline) {
        jdbc.update("update inventory_hold set expires_at = ? where id = ?", Timestamp.from(deadline),
                holdOf(bookingId));
        jdbc.update("update booking set expires_at = ? where id = ?", Timestamp.from(deadline), bookingId);
    }
}
