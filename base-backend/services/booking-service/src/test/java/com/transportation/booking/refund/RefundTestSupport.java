package com.transportation.booking.refund;

import static com.transportation.booking.FixedClockConfig.NOW;

import com.transportation.booking.payment.CallbackTestSupport;
import com.transportation.booking.refund.domain.RefundService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;

abstract class RefundTestSupport extends CallbackTestSupport {

    @Autowired
    RefundService refunds;

    /** The database is shared with other tests, which leave refunds behind. */
    @BeforeEach
    void nothingElseToRefund() {
        jdbc.update("update refund set status = 'SUCCEEDED' where status = 'PENDING'");
    }

    /** A booking whose money came too late, so that its refund waits to be sent. */
    UUID bookingPaidTooLate() throws Exception {
        UUID booking = booked(customer, openTrip(), "A01");
        UUID payment = payment(customer, booking);
        endsAt(booking, NOW);
        callback(payment, "SUCCEEDED");
        return booking;
    }

    Map<String, Object> refundOf(UUID booking) {
        return jdbc.queryForMap("select * from refund where booking_id = ?", booking);
    }

    List<Map<String, Object>> attempts(UUID booking) {
        return jdbc.queryForList("select t.* from refund_transaction t join refund r on r.id = t.refund_id"
                + " where r.booking_id = ? order by t.attempt_no", booking);
    }

    /** As if the time for the next attempt had come. */
    void isDue(UUID booking) {
        jdbc.update("update refund set next_attempt_at = now() - interval '100 years' where booking_id = ?", booking);
    }
}
