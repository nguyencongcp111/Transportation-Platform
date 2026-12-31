package com.transportation.booking.refund;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.booking.support.Together;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.RepeatedTest;

class RefundConcurrencyTest extends RefundTestSupport {

    @RepeatedTest(20)
    void twoWorkersSendOneRefund() throws Exception {
        UUID booking = bookingPaidTooLate();
        assertThat(Together.run(List.of(() -> refunds.sendDue(20), () -> refunds.sendDue(20))))
                .containsExactlyInAnyOrder(0, 1);
        assertThat(GATEWAY.refundKeys()).hasSize(1);
        assertThat(attempts(booking)).hasSize(1);
    }
}
