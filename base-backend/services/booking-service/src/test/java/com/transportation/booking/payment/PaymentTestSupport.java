package com.transportation.booking.payment;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.order.BookingTestSupport;
import com.transportation.booking.support.TestTokens;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.test.web.servlet.ResultActions;

public abstract class PaymentTestSupport extends BookingTestSupport {

    protected final UUID customer = UUID.randomUUID();

    @BeforeEach
    void freshGateway() {
        GATEWAY.reset();
    }

    protected ResultActions pay(UUID customer, UUID bookingId) throws Exception {
        return mvc.perform(post("/api/bookings/{id}/payments", bookingId)
                .header("Authorization", TestTokens.bearer(customer, "customer"))
                .contentType(APPLICATION_JSON).content("{\"method\":\"QR\"}"));
    }

    /** Starts a payment and returns its id. */
    protected UUID payment(UUID customer, UUID bookingId) throws Exception {
        return paymentId(pay(customer, bookingId).andExpect(status().isCreated()));
    }

    protected static UUID paymentId(ResultActions payment) throws Exception {
        return UUID.fromString(JsonPath.read(payment.andReturn().getResponse().getContentAsString(), "$.paymentId"));
    }

    protected String paymentStatus(UUID paymentId) {
        return jdbc.queryForObject("select status from payment where id = ?", String.class, paymentId);
    }
}
