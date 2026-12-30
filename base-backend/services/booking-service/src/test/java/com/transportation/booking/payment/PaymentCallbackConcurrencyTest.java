package com.transportation.booking.payment;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import com.transportation.booking.order.domain.BookingExpiryService;
import com.transportation.booking.support.Together;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;

class PaymentCallbackConcurrencyTest extends CallbackTestSupport {

    @Autowired
    BookingExpiryService expiry;

    private Callable<Integer> sending(String body) {
        return () -> send(body).andReturn().getResponse().getStatus();
    }

    private static String success(UUID payment) {
        return body("evt-" + payment, payment, "SUCCEEDED", 200_000);
    }

    @RepeatedTest(20)
    void theSameEventTwiceAtOnce() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        assertThat(Together.run(List.of(sending(success(payment)), sending(success(payment)))))
                .containsExactly(200, 200);
        assertThat(callbacksLogged(payment)).isEqualTo(1);
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
        assertThat(refunds(booking)).isEmpty();
    }

    @RepeatedTest(20)
    void paymentAgainstTheExpiryJob() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        endsAt(booking, NOW);
        List<Object> results = Together.run(List.of(sending(success(payment)), () -> expiry.expireDue(1000)));
        assertThat(results.get(0)).isEqualTo(200);
        assertThat(results.get(1)).isInstanceOf(Integer.class);
        view(customer, booking).andExpect(jsonPath("$.status").value("EXPIRED"));
        assertThat(refunds(booking)).singleElement()
                .satisfies(refund -> assertThat(refund).containsEntry("reason", "LATE_PAYMENT"));
        // The job skips a booking whose payment is being handled; its next run tidies up.
        expiry.expireDue(1000);
        assertThat(bookingStatus(booking)).isEqualTo("EXPIRED");
    }

    @RepeatedTest(20)
    void twoPaymentsSucceedingAtOnce() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID first = payment(customer, booking);
        callback(first, "EXPIRED");
        UUID second = payment(customer, booking);
        assertThat(Together.run(List.of(sending(success(first)), sending(success(second)))))
                .containsExactly(200, 200);
        assertThat(bookingStatus(booking)).isEqualTo("CONFIRMED");
        assertThat(refunds(booking)).singleElement()
                .satisfies(refund -> assertThat(refund).containsEntry("reason", "DUPLICATE_PAYMENT"));
    }

    /** Old money and new money for one seat: the seat goes to who holds it now, the old money goes back. */
    @RepeatedTest(20)
    void lateMoneyAgainstTheNewBuyer() throws Exception {
        UUID trip = openTrip();
        UUID old = booked(customer, trip, "A01");
        UUID oldPayment = payment(customer, old);
        endsAt(old, NOW);
        UUID rival = UUID.randomUUID();
        UUID fresh = booked(rival, trip, "A01");
        UUID freshPayment = payment(rival, fresh);
        assertThat(Together.run(List.of(sending(success(oldPayment)), sending(success(freshPayment)))))
                .containsExactly(200, 200);
        assertThat(bookingStatus(fresh)).isEqualTo("CONFIRMED");
        assertThat(seatStatus(trip, "A01")).isEqualTo("SOLD");
        assertThat(seatHold(trip, "A01")).isEqualTo(holdOf(fresh));
        assertThat(refunds(fresh)).isEmpty();
        assertThat(tickets(old)).containsOnlyNulls();
        assertThat(refunds(old)).singleElement()
                .satisfies(refund -> assertThat(refund).containsEntry("reason", "LATE_PAYMENT"));
    }

    @RepeatedTest(20)
    void threeCopiesOfOneResult() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        Callable<Integer> copy = sending(success(payment));
        assertThat(Together.run(List.of(copy, copy, copy))).containsExactly(200, 200, 200);
        List<String> tickets = tickets(booking);
        assertThat(tickets).singleElement().asString().startsWith("VE");
        assertThat(copy.call()).isEqualTo(200);
        assertThat(tickets(booking)).as("a ticket code never changes").isEqualTo(tickets);
        assertThat(callbacksLogged(payment)).isEqualTo(1);
        assertThat(refunds(booking)).isEmpty();
    }
}
