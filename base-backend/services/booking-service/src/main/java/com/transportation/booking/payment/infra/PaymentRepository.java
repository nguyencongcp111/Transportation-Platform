package com.transportation.booking.payment.infra;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** SQL for payments. State changes are conditional statements; callers own the transaction and the lock order. */
@Repository
public class PaymentRepository {

    public static final String CREATE_REQUEST = "CREATE_REQUEST";
    public static final String CALLBACK = "CALLBACK";

    public record PaymentRow(UUID id, UUID bookingId, String method, long amount, String status,
            String gatewayTransactionRef, String qrPayload, Instant gatewayDeadline, String failureReason) {

        public static final String PENDING = "PENDING";

        public boolean isPending() {
            return PENDING.equals(status);
        }
    }

    private static final String COLUMNS = "select * from payment";

    private static final RowMapper<PaymentRow> PAYMENT = (rs, row) -> new PaymentRow(rs.getObject("id", UUID.class),
            rs.getObject("booking_id", UUID.class), rs.getString("method"), rs.getLong("amount"),
            rs.getString("status"), rs.getString("gateway_transaction_ref"), rs.getString("qr_payload"),
            rs.getObject("gateway_deadline", OffsetDateTime.class).toInstant(), rs.getString("failure_reason"));

    private final JdbcClient jdbc;

    public PaymentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<PaymentRow> find(UUID paymentId) {
        return jdbc.sql(COLUMNS + " where id = :id").param("id", paymentId).query(PAYMENT).optional();
    }

    /** The newest attempt to pay this booking; a pending one is always the newest. */
    public Optional<PaymentRow> findLatest(UUID bookingId) {
        return jdbc.sql(COLUMNS + " where booking_id = :bookingId order by seq desc limit 1")
                .param("bookingId", bookingId).query(PAYMENT).optional();
    }

    public void insert(UUID paymentId, UUID bookingId, String method, long amount, Instant gatewayDeadline,
            Instant now) {
        jdbc.sql("insert into payment (id, booking_id, method, amount, status, gateway_deadline, created_at)"
                        + " values (:id, :bookingId, :method, :amount, 'PENDING', :deadline, :now)")
                .param("id", paymentId).param("bookingId", bookingId).param("method", method)
                .param("amount", amount).param("deadline", utc(gatewayDeadline)).param("now", utc(now))
                .update();
    }

    /** Keeps the first answer: a repeated request to the gateway brings the same one again. */
    public void accept(UUID paymentId, String gatewayTransactionRef, String qrPayload) {
        jdbc.sql("update payment set gateway_transaction_ref = :ref, qr_payload = :qr"
                        + " where id = :id and qr_payload is null")
                .param("ref", gatewayTransactionRef).param("qr", qrPayload).param("id", paymentId).update();
    }

    /** PENDING → FAILED; false when the payment already had a result. */
    public boolean fail(UUID paymentId, String reason) {
        return jdbc.sql("update payment set status = 'FAILED', failure_reason = :reason"
                        + " where id = :id and status = 'PENDING'")
                .param("reason", reason).param("id", paymentId).update() == 1;
    }

    /**
     * PENDING or EXPIRED → SUCCEEDED: money may arrive after the gateway gave up. False when already ended. Keeps the
     * reference if we never got it from the gateway's answer: a refund needs it.
     */
    public boolean succeed(UUID paymentId, String gatewayTransactionRef, Instant paidAt, Instant now) {
        return jdbc.sql("update payment set status = 'SUCCEEDED', paid_at = :paidAt, callback_received_at = :now,"
                        + " gateway_transaction_ref = coalesce(gateway_transaction_ref, :ref)"
                        + " where id = :id and status in ('PENDING', 'EXPIRED')")
                .param("paidAt", utc(paidAt)).param("now", utc(now)).param("ref", gatewayTransactionRef)
                .param("id", paymentId).update() == 1;
    }

    /** PENDING → FAILED or EXPIRED, as reported by the gateway; false when the payment already had a result. */
    public boolean end(UUID paymentId, String status, String reason, Instant now) {
        return jdbc.sql("update payment set status = :status, failure_reason = :reason, callback_received_at = :now"
                        + " where id = :id and status = 'PENDING'")
                .param("status", status).param("reason", reason).param("now", utc(now)).param("id", paymentId)
                .update() == 1;
    }

    /** Logs one exchange with the gateway; false when this event id is already there. */
    public boolean addTransaction(UUID paymentId, String type, String gatewayEventId, String payloadJson,
            Integer httpStatus, Instant now) {
        return jdbc.sql("insert into payment_transaction (payment_id, type, gateway_event_id, payload, http_status,"
                        + " occurred_at) values (:paymentId, :type, :eventId, cast(:payload as jsonb), :httpStatus,"
                        + " :now) on conflict (gateway_event_id) do nothing")
                .param("paymentId", paymentId).param("type", type).param("eventId", gatewayEventId)
                .param("payload", payloadJson).param("httpStatus", httpStatus).param("now", utc(now))
                .update() == 1;
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
