package com.transportation.booking.payment;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.transportation.booking.payment.infra.PaymentProperties;
import com.transportation.booking.support.Together;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;

class StartPaymentTest extends PaymentTestSupport {

    @Test
    void asksTheGatewayAndReturnsTheQr() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01", "B01");
        UUID payment = paymentId(pay(customer, booking).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.method").value("QR"))
                .andExpect(jsonPath("$.amount").value(550_000))
                .andExpect(jsonPath("$.paySecondsLeft").value(540)));
        view(customer, booking).andExpect(jsonPath("$.payment.gatewayTransactionRef").value("SIM-" + payment))
                .andExpect(jsonPath("$.payment.qrPayload").value("http://bank.test/SIM-" + payment))
                .andExpect(jsonPath("$.refund").value(nullValue()));
        String request = GATEWAY.requests().getFirst();
        assertThat((String) JsonPath.read(request, "$.paymentId")).isEqualTo(payment.toString());
        assertThat((Integer) JsonPath.read(request, "$.amount")).isEqualTo(550_000);
        assertThat((String) JsonPath.read(request, "$.deadline")).isEqualTo(NOW.plusSeconds(540).toString());
        assertThat((String) JsonPath.read(request, "$.description")).isEqualTo(
                "Dat ve " + jdbc.queryForObject("select booking_code from booking where id = ?", String.class, booking));
        assertThat((String) JsonPath.read(request, "$.callbackUrl"))
                .isEqualTo("http://localhost:8080/api/payment-callbacks/simulator");
        assertThat(jdbc.queryForObject("select http_status from payment_transaction where payment_id = ?"
                + " and type = 'CREATE_REQUEST'", Integer.class, payment)).isEqualTo(201);
    }

    @Test
    void aPendingPaymentIsReturnedAgain() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        assertThat(paymentId(pay(customer, booking).andExpect(status().isOk())
                .andExpect(jsonPath("$.qrPayload").value("http://bank.test/SIM-" + payment)))).isEqualTo(payment);
        assertThat(GATEWAY.requests()).hasSize(1);
    }

    @Test
    void theGatewayBeingDownCanBeRetried() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        GATEWAY.down(true);
        pay(customer, booking).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("PAYMENT_GATEWAY_UNAVAILABLE"));
        UUID payment = jdbc.queryForObject("select id from payment where booking_id = ?"
                + " and gateway_transaction_ref is null and status = 'PENDING'", UUID.class, booking);
        GATEWAY.down(false);
        assertThat(paymentId(pay(customer, booking).andExpect(status().isOk())
                .andExpect(jsonPath("$.qrPayload").value("http://bank.test/SIM-" + payment)))).isEqualTo(payment);
    }

    @RepeatedTest(10)
    void twoTabsRetryingTogetherShareOnePayment() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        GATEWAY.down(true);
        pay(customer, booking).andExpect(status().isServiceUnavailable());
        GATEWAY.down(false);
        Callable<Integer> tab = () -> pay(customer, booking).andReturn().getResponse().getStatus();
        assertThat(Together.run(List.of(tab, tab))).containsExactly(200, 200);
        assertThat(jdbc.queryForObject("select count(*) from payment where booking_id = ?", Integer.class, booking))
                .isEqualTo(1);
    }

    @Test
    void aLostAnswerIsAskedAgainWithTheSameId() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        GATEWAY.answerLate(Duration.ofMillis(1500));
        UUID payment = payment(customer, booking);
        assertThat(GATEWAY.requests()).hasSize(2).allMatch(body -> body.contains(payment.toString()));
    }

    @Test
    void theGatewayRefusingFailsTheAttempt() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        GATEWAY.refuseNext(409, "PAYMENT_DEADLINE_PASSED");
        UUID refused = paymentId(pay(customer, booking).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("FAILED"))
                .andExpect(jsonPath("$.failureReason").value("PAYMENT_DEADLINE_PASSED"))
                .andExpect(jsonPath("$.paySecondsLeft").value(0)));
        assertThat(payment(customer, booking)).isNotEqualTo(refused);
        assertThat(bookingStatus(booking)).isEqualTo("PENDING_PAYMENT");
    }

    @Test
    void noPaymentInTheLastMinute() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        endsAt(booking, NOW.plusSeconds(60));
        pay(customer, booking).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_EXPIRED"));
        endsAt(booking, NOW.plusSeconds(61));
        pay(customer, booking).andExpect(status().isCreated()).andExpect(jsonPath("$.paySecondsLeft").value(1));
    }

    @Test
    void onlyPendingBookingsCanBePaid() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        pay(UUID.randomUUID(), booking).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("BOOKING_NOT_FOUND"));
        jdbc.update("update booking set status = 'CONFIRMED' where id = ?", booking);
        pay(customer, booking).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_NOT_PAYABLE"));
        jdbc.update("update booking set status = 'EXPIRED' where id = ?", booking);
        pay(customer, booking).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BOOKING_EXPIRED"));
        assertThat(GATEWAY.requests()).isEmpty();
    }

    @Test
    void theBookingShowsItsLatestPayment() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        view(customer, booking).andExpect(jsonPath("$.payment").value(nullValue()));
        jdbc.update("update payment set status = 'FAILED', failure_reason = 'DECLINED' where id = ?",
                payment(customer, booking));
        view(customer, booking).andExpect(jsonPath("$.payment.status").value("FAILED"));
        UUID second = payment(customer, booking);
        view(customer, booking).andExpect(jsonPath("$.payment.status").value("PENDING"))
                .andExpect(jsonPath("$.payment.paymentId").value(second.toString()));
    }

    @Test
    void nothingStartsWithoutTheSecret() {
        assertThatThrownBy(() -> new PaymentProperties("http://a", "http://b", Duration.ofSeconds(1), " "))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("PAYMENT_SIMULATOR_SECRET");
    }
}
