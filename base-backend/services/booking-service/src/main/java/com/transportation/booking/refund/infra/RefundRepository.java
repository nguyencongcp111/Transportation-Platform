package com.transportation.booking.refund.infra;

import com.transportation.booking.order.api.BookingResponse.Refund;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** SQL for refunds. State changes are conditional statements; callers own the transaction. */
@Repository
public class RefundRepository {

    /** A refund one worker has to itself for a while; {@code attemptCount} counts the attempts before this one. */
    public record RefundTask(UUID id, String gatewayTransactionRef, long amount, int attemptCount) {
    }

    /** No other worker has recorded this attempt. */
    private static final String UNCHANGED = " where id = :id and status = 'PENDING' and attempt_count = :attempts";

    private final JdbcClient jdbc;

    public RefundRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** A refund waiting to be sent to the gateway (design §8.10). */
    public void insert(UUID paymentId, UUID bookingId, long amount, String reason, Instant now) {
        jdbc.sql("insert into refund (id, payment_id, booking_id, amount, reason, status, next_attempt_at, created_at)"
                        + " values (:id, :paymentId, :bookingId, :amount, :reason, 'PENDING', :now, :now)")
                .param("id", UUID.randomUUID()).param("paymentId", paymentId).param("bookingId", bookingId)
                .param("amount", amount).param("reason", reason).param("now", utc(now))
                .update();
    }

    public Optional<Refund> findLatest(UUID bookingId) {
        return jdbc.sql("select status, reason, amount from refund where booking_id = :bookingId"
                        + " order by created_at desc, id limit 1")
                .param("bookingId", bookingId)
                .query((rs, row) -> new Refund(rs.getString("status"), rs.getString("reason"), rs.getLong("amount")))
                .optional();
    }

    /** Takes the refund that has been due longest; other workers leave it alone until the lease ends. */
    public Optional<RefundTask> claimNext(Instant now, Duration lease) {
        return jdbc.sql("""
                        update refund r set lease_until = :until
                        from payment p
                        where p.id = r.payment_id and r.id = (
                            select id from refund
                            where status = 'PENDING' and next_attempt_at <= :now
                              and (lease_until is null or lease_until < :now)
                            order by next_attempt_at, id limit 1
                            for update skip locked)
                        returning r.id, p.gateway_transaction_ref, r.amount, r.attempt_count""")
                .param("until", utc(now.plus(lease))).param("now", utc(now))
                .query((rs, row) -> new RefundTask(rs.getObject("id", UUID.class),
                        rs.getString("gateway_transaction_ref"), rs.getLong("amount"), rs.getInt("attempt_count")))
                .optional();
    }

    /** PENDING → SUCCEEDED; false when another worker already recorded this attempt. */
    public boolean succeed(RefundTask task, Instant now) {
        return jdbc.sql("update refund set status = 'SUCCEEDED', completed_at = :now, attempt_count = attempt_count + 1,"
                        + " lease_until = null, last_error = null" + UNCHANGED)
                .param("now", utc(now)).param("id", task.id()).param("attempts", task.attemptCount()).update() == 1;
    }

    /** Stays PENDING for another attempt; false as above. */
    public boolean retryAt(RefundTask task, Instant nextAttempt, String error) {
        return jdbc.sql("update refund set next_attempt_at = :next, attempt_count = attempt_count + 1,"
                        + " lease_until = null, last_error = :error" + UNCHANGED)
                .param("next", utc(nextAttempt)).param("error", error).param("id", task.id())
                .param("attempts", task.attemptCount()).update() == 1;
    }

    /** PENDING → MANUAL_REVIEW: a person has to look at it; false as above. */
    public boolean giveUp(RefundTask task, String error) {
        return jdbc.sql("update refund set status = 'MANUAL_REVIEW', attempt_count = attempt_count + 1,"
                        + " lease_until = null, last_error = :error" + UNCHANGED)
                .param("error", error).param("id", task.id()).param("attempts", task.attemptCount()).update() == 1;
    }

    /** Logs one attempt, after the refund itself was updated. */
    public void addTransaction(RefundTask task, String outcome, String gatewayRefundRef, String payloadJson,
            Instant now) {
        jdbc.sql("insert into refund_transaction (refund_id, attempt_no, outcome, gateway_refund_ref, payload,"
                        + " occurred_at) values (:id, :attempt, :outcome, :ref, cast(:payload as jsonb), :now)")
                .param("id", task.id()).param("attempt", task.attemptCount() + 1).param("outcome", outcome)
                .param("ref", gatewayRefundRef).param("payload", payloadJson).param("now", utc(now))
                .update();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
