package com.transportation.booking.refund.infra;

import com.transportation.booking.order.api.BookingResponse.Refund;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RefundRepository {

    private final JdbcClient jdbc;

    public RefundRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** A refund waiting to be sent to the gateway (design §8.10). */
    public void insert(UUID paymentId, UUID bookingId, long amount, String reason, Instant now) {
        jdbc.sql("insert into refund (id, payment_id, booking_id, amount, reason, status, next_attempt_at, created_at)"
                        + " values (:id, :paymentId, :bookingId, :amount, :reason, 'PENDING', :now, :now)")
                .param("id", UUID.randomUUID()).param("paymentId", paymentId).param("bookingId", bookingId)
                .param("amount", amount).param("reason", reason).param("now", now.atOffset(ZoneOffset.UTC))
                .update();
    }

    public Optional<Refund> findLatest(UUID bookingId) {
        return jdbc.sql("select status, reason, amount from refund where booking_id = :bookingId"
                        + " order by created_at desc, id limit 1")
                .param("bookingId", bookingId)
                .query((rs, row) -> new Refund(rs.getString("status"), rs.getString("reason"), rs.getLong("amount")))
                .optional();
    }
}
