package com.transportation.booking.refund;

import static com.transportation.booking.FixedClockConfig.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import com.transportation.booking.refund.domain.RefundJob;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

class RefundWorkerTest extends RefundTestSupport {

    @Autowired
    ApplicationContext context;

    @Test
    void sendsTheRefundAndMarksItDone() throws Exception {
        UUID booking = bookingPaidTooLate();
        assertThat(refunds.sendDue(20)).isEqualTo(1);
        assertThat(refundOf(booking)).containsEntry("status", "SUCCEEDED").containsEntry("attempt_count", 1)
                .containsEntry("completed_at", Timestamp.from(NOW)).containsEntry("lease_until", null);
        String refundId = refundOf(booking).get("id").toString();
        assertThat(GATEWAY.refundKeys()).containsExactly(refundId);
        assertThat(attempts(booking)).singleElement().satisfies(attempt -> assertThat(attempt)
                .containsEntry("outcome", "SUCCEEDED").containsEntry("gateway_refund_ref", "RF-" + refundId));
        view(customer, booking).andExpect(jsonPath("$.refund.status").value("SUCCEEDED"));
        assertThat(refunds.sendDue(20)).isZero();
        assertThat(GATEWAY.refundKeys()).hasSize(1);
    }

    @Test
    void aDownGatewayIsTriedAgainLater() throws Exception {
        UUID booking = bookingPaidTooLate();
        GATEWAY.down(true);
        assertThat(refunds.sendDue(20)).isZero();
        assertThat(refundOf(booking)).containsEntry("status", "PENDING").containsEntry("attempt_count", 1)
                .containsEntry("next_attempt_at", Timestamp.from(NOW.plusSeconds(60)))
                .containsEntry("lease_until", null);
        GATEWAY.down(false);
        assertThat(refunds.sendDue(20)).as("too early for the next attempt").isZero();
        assertThat(GATEWAY.refundKeys()).isEmpty();
    }

    @Test
    void aLostAnswerIsSentAgainWithTheSameKey() throws Exception {
        UUID booking = bookingPaidTooLate();
        GATEWAY.answerRefundLate(Duration.ofMillis(1500));
        assertThat(refunds.sendDue(20)).isZero();
        isDue(booking);
        assertThat(refunds.sendDue(20)).isEqualTo(1);
        String refundId = refundOf(booking).get("id").toString();
        assertThat(GATEWAY.refundKeys()).containsExactly(refundId, refundId);
        assertThat(attempts(booking)).extracting(attempt -> attempt.get("outcome"))
                .containsExactly("UNAVAILABLE", "SUCCEEDED");
    }

    @Test
    void givesUpAfterFiveAttempts() throws Exception {
        UUID booking = bookingPaidTooLate();
        GATEWAY.down(true);
        for (int minutes : new int[] {1, 2, 4, 8}) {
            refunds.sendDue(20);
            assertThat(refundOf(booking)).containsEntry("status", "PENDING")
                    .containsEntry("next_attempt_at", Timestamp.from(NOW.plusSeconds(60L * minutes)));
            isDue(booking);
        }
        refunds.sendDue(20);
        assertThat(refundOf(booking)).containsEntry("status", "MANUAL_REVIEW").containsEntry("attempt_count", 5);
        assertThat(attempts(booking)).hasSize(5);
    }

    @Test
    void aRefusalNeedsAPerson() throws Exception {
        UUID booking = bookingPaidTooLate();
        GATEWAY.refuseNextRefund(404, "PAYMENT_NOT_FOUND");
        assertThat(refunds.sendDue(20)).isZero();
        assertThat(refundOf(booking)).containsEntry("status", "MANUAL_REVIEW")
                .containsEntry("last_error", "PAYMENT_NOT_FOUND");
        assertThat(attempts(booking)).singleElement()
                .satisfies(attempt -> assertThat(attempt).containsEntry("outcome", "REFUSED"));
    }

    @Test
    void aServerErrorIsNotARefusal() throws Exception {
        UUID booking = bookingPaidTooLate();
        GATEWAY.refuseNextRefund(500, "INTERNAL_ERROR");
        refunds.sendDue(20);
        assertThat(refundOf(booking)).containsEntry("status", "PENDING").containsEntry("attempt_count", 1);
    }

    @Test
    void aCrashedWorkerDoesNotBlockTheRefund() throws Exception {
        UUID booking = bookingPaidTooLate();
        leasedUntil(booking, NOW.plusSeconds(1));
        assertThat(refunds.sendDue(20)).as("another worker is on it").isZero();
        assertThat(GATEWAY.refundKeys()).isEmpty();
        leasedUntil(booking, NOW.minusSeconds(1));
        assertThat(refunds.sendDue(20)).isEqualTo(1);
    }

    private void leasedUntil(UUID booking, Instant until) {
        jdbc.update("update refund set lease_until = ? where booking_id = ?", Timestamp.from(until), booking);
    }

    @Test
    void oneBadRefundDoesNotStopTheOthers() throws Exception {
        UUID first = bookingPaidTooLate();
        isDue(first); // the older one is sent first
        UUID second = bookingPaidTooLate();
        GATEWAY.refuseNextRefund(409, "PAYMENT_NOT_PAID");
        assertThat(refunds.sendDue(20)).isEqualTo(1);
        assertThat(refundOf(first)).containsEntry("status", "MANUAL_REVIEW");
        assertThat(refundOf(second)).containsEntry("status", "SUCCEEDED");
    }

    @Test
    void respectsTheLimit() throws Exception {
        bookingPaidTooLate();
        bookingPaidTooLate();
        assertThat(refunds.sendDue(1)).isEqualTo(1);
        assertThat(GATEWAY.refundKeys()).hasSize(1);
    }

    @Test
    void theJobIsOffInTests() {
        assertThat(context.getBeanNamesForType(RefundJob.class)).isEmpty();
    }
}
