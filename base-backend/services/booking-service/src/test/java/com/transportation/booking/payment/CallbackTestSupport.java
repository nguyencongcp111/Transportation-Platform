package com.transportation.booking.payment;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.transportation.booking.payment.domain.CallbackSignature;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.test.web.servlet.ResultActions;

/** Sends callbacks the way the payment gateway does. */
public abstract class CallbackTestSupport extends PaymentTestSupport {

    protected static final String SECRET = "test-simulator-secret";

    protected static String body(String eventId, UUID paymentId, String result, long amount) {
        return """
                {"eventId":"%s","paymentId":"%s","gatewayTransactionRef":"SIM-%s","result":"%s","amount":%d,\
                "occurredAt":"2026-12-16T02:59:30Z"}""".formatted(eventId, paymentId, paymentId, result, amount);
    }

    protected ResultActions send(String body, String timestamp, String signature) throws Exception {
        var request = post("/api/payment-callbacks/simulator").contentType(APPLICATION_JSON).content(body);
        if (timestamp != null) {
            request.header("X-Simulator-Timestamp", timestamp);
        }
        if (signature != null) {
            request.header("X-Simulator-Signature", signature);
        }
        return mvc.perform(request);
    }

    protected ResultActions send(String body) throws Exception {
        String timestamp = String.valueOf(NOW.getEpochSecond());
        return send(body, timestamp, CallbackSignature.sign(SECRET, timestamp, body));
    }

    /** A new event about this payment, with the right amount. */
    protected ResultActions callback(UUID paymentId, String result) throws Exception {
        long amount = jdbc.queryForObject("select amount from payment where id = ?", Long.class, paymentId);
        return send(body(UUID.randomUUID().toString(), paymentId, result, amount));
    }

    protected List<Map<String, Object>> refunds(UUID bookingId) {
        return jdbc.queryForList("select * from refund where booking_id = ?", bookingId);
    }

    protected int callbacksLogged(UUID paymentId) {
        return jdbc.queryForObject("select count(*) from payment_transaction where payment_id = ?"
                + " and type = 'CALLBACK'", Integer.class, paymentId);
    }

    protected List<String> tickets(UUID bookingId) {
        return jdbc.queryForList("select ticket_code from booking_item where booking_id = ? order by seat_code",
                String.class, bookingId);
    }
}
