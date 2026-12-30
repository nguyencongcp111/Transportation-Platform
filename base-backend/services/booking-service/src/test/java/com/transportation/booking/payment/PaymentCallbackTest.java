package com.transportation.booking.payment;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.transportation.booking.inventory.SeatHolds;
import com.transportation.booking.order.domain.BookingExpiryService;
import com.transportation.booking.payment.domain.CallbackSignature;
import com.transportation.booking.support.TestTokens;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class PaymentCallbackTest extends CallbackTestSupport {

    @Autowired
    BookingExpiryService expiry;

    private void onlyRefund(UUID booking, UUID payment, String reason, long amount) {
        assertThat(refunds(booking)).singleElement().satisfies(refund -> assertThat(refund)
                .containsEntry("payment_id", payment).containsEntry("reason", reason)
                .containsEntry("amount", amount).containsEntry("status", "PENDING"));
    }

    @Test
    void successConfirmsTheBooking() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01", "B01");
        UUID payment = payment(customer, booking);
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        view(customer, booking).andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.confirmedAt").value(NOW.toString()))
                .andExpect(jsonPath("$.remainingSeconds").value(0))
                .andExpect(jsonPath("$.payment.status").value("SUCCEEDED"));
        assertThat(seatStatus(trip, "A01")).isEqualTo("SOLD");
        assertThat(seatStatus(trip, "B01")).isEqualTo("SOLD");
        assertThat(holdStatus(holdOf(booking))).isEqualTo("CONVERTED");
        assertThat(tickets(booking)).hasSize(2).doesNotHaveDuplicates()
                .allMatch(code -> code.matches("VE[2-9A-HJKMNP-Z]{10}"));
        assertThat(jdbc.queryForMap("select paid_at, callback_received_at from payment where id = ?", payment))
                .containsEntry("paid_at", Timestamp.from(Instant.parse("2026-12-16T02:59:30Z")))
                .containsEntry("callback_received_at", Timestamp.from(NOW));
        assertThat(jdbc.queryForMap("select * from booking_status_history where booking_id = ? and to_status ="
                + " 'CONFIRMED'", booking)).containsEntry("from_status", "PENDING_PAYMENT")
                .containsEntry("reason", "PAYMENT_SUCCEEDED").containsEntry("actor", "PAYMENT_GATEWAY");
        assertThat(refunds(booking)).isEmpty();
    }

    /** Our request may time out although the gateway took it; without the reference no refund is possible. */
    @Test
    void aCallbackBringsTheReferenceWeNeverGot() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        jdbc.update("update payment set gateway_transaction_ref = null, qr_payload = null where id = ?", payment);
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select gateway_transaction_ref from payment where id = ?", String.class,
                payment)).isEqualTo("SIM-" + payment);
    }

    @Test
    void failureKeepsTheBookingPayable() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        UUID payment = payment(customer, booking);
        callback(payment, "FAILED").andExpect(status().isOk());
        assertThat(paymentStatus(payment)).isEqualTo("FAILED");
        assertThat(bookingStatus(booking)).isEqualTo("PENDING_PAYMENT");
        assertThat(seatStatus(trip, "A01")).isEqualTo("HELD");
        assertThat(payment(customer, booking)).isNotEqualTo(payment);
    }

    @Test
    void expiryKeepsTheBookingPayable() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        callback(payment, "EXPIRED").andExpect(status().isOk());
        assertThat(paymentStatus(payment)).isEqualTo("EXPIRED");
        assertThat(bookingStatus(booking)).isEqualTo("PENDING_PAYMENT");
        assertThat(payment(customer, booking)).isNotEqualTo(payment);
    }

    @Test
    void aRepeatedEventChangesNothing() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        String body = body("evt-" + payment, payment, "SUCCEEDED", 200_000);
        send(body).andExpect(status().isOk());
        List<String> tickets = tickets(booking);
        send(body).andExpect(status().isOk());
        assertThat(callbacksLogged(payment)).isEqualTo(1);
        assertThat(tickets(booking)).isEqualTo(tickets);
        assertThat(refunds(booking)).isEmpty();
    }

    @Test
    void latePaymentIsRefunded() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        UUID payment = payment(customer, booking);
        endsAt(booking, NOW);
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        assertThat(paymentStatus(payment)).isEqualTo("SUCCEEDED");
        assertThat(seatStatus(trip, "A01")).isNotEqualTo("SOLD");
        onlyRefund(booking, payment, "LATE_PAYMENT", 200_000L);
        view(customer, booking).andExpect(jsonPath("$.status").value("EXPIRED"))
                .andExpect(jsonPath("$.refund.status").value("PENDING"))
                .andExpect(jsonPath("$.refund.reason").value("LATE_PAYMENT"))
                .andExpect(jsonPath("$.refund.amount").value(200_000));
    }

    @Test
    void lateMoneyNeverTakesSeatsBack() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        UUID payment = payment(customer, booking);
        endsAt(booking, NOW);
        expiry.expireDue(1000);
        UUID other = held(UUID.randomUUID(), trip, "A01");
        SeatHolds.sell(jdbc, trip, "A01");
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        assertThat(bookingStatus(booking)).isEqualTo("EXPIRED");
        assertThat(seatHold(trip, "A01")).isEqualTo(other);
        assertThat(seatStatus(trip, "A01")).isEqualTo("SOLD");
        onlyRefund(booking, payment, "LATE_PAYMENT", 200_000L);
    }

    @Test
    void aCancelledTripIsRefunded() throws Exception {
        UUID trip = openTrip();
        UUID booking = booked(customer, trip, "A01");
        UUID payment = payment(customer, booking);
        jdbc.update("update trip_inventory set status = 'CANCELLED' where trip_id = ?", trip);
        jdbc.update("update booking set status = 'CANCELLED' where id = ?", booking);
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        assertThat(bookingStatus(booking)).isEqualTo("CANCELLED");
        onlyRefund(booking, payment, "TRIP_CANCELLED", 200_000L);
    }

    @Test
    void aSecondSuccessfulPaymentIsRefunded() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID first = payment(customer, booking);
        callback(first, "EXPIRED");
        UUID second = payment(customer, booking);
        callback(second, "SUCCEEDED");
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
        callback(first, "SUCCEEDED").andExpect(status().isOk());
        assertThat(paymentStatus(first)).isEqualTo("SUCCEEDED");
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
        onlyRefund(booking, first, "DUPLICATE_PAYMENT", 200_000L);
    }

    @Test
    void aFailureAfterSuccessIsIgnored() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        callback(payment, "SUCCEEDED");
        callback(payment, "FAILED").andExpect(status().isOk());
        callback(payment, "SUCCEEDED").andExpect(status().isOk());
        assertThat(paymentStatus(payment)).isEqualTo("SUCCEEDED");
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
        assertThat(refunds(booking)).isEmpty();
    }

    @Test
    void refusesForgedAndMismatchedCallbacks() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        String good = body("evt-" + payment, payment, "SUCCEEDED", 200_000);
        String now = String.valueOf(NOW.getEpochSecond());
        for (String signature : new String[] {null, "", CallbackSignature.sign("another-secret", now, good)}) {
            send(good, now, signature).andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_CALLBACK_SIGNATURE"));
        }
        send(good, null, CallbackSignature.sign(SECRET, now, good)).andExpect(status().isUnauthorized());
        for (String wrong : new String[] {body("e1-" + payment, payment, "SUCCEEDED", 1),
                body("e2-" + payment, UUID.randomUUID(), "SUCCEEDED", 200_000),
                good.replace("SIM-" + payment, "SIM-other")}) {
            send(wrong).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CALLBACK_MISMATCH"));
        }
        send("{\"eventId\":\"x\"}").andExpect(status().isBadRequest());
        send("not json").andExpect(status().isBadRequest());
        assertThat(paymentStatus(payment)).isEqualTo("PENDING");
        assertThat(bookingStatus(booking)).isEqualTo("PENDING_PAYMENT");
        assertThat(callbacksLogged(payment)).isZero();
    }

    @Test
    void anExpiredAccessTokenDoesNotMatter() throws Exception {
        UUID payment = payment(customer, booked(customer, openTrip(), "A01"));
        String body = body("evt-" + payment, payment, "SUCCEEDED", 200_000);
        String now = String.valueOf(NOW.getEpochSecond());
        mvc.perform(post("/api/payment-callbacks/simulator").contentType(APPLICATION_JSON).content(body)
                        .header("X-Simulator-Timestamp", now)
                        .header("X-Simulator-Signature", CallbackSignature.sign(SECRET, now, body))
                        .header("Authorization", "Bearer " + TestTokens.issue(customer, NOW.minusSeconds(120),
                                TestTokens.ISSUER, "customer")))
                .andExpect(status().isOk());
    }
}
