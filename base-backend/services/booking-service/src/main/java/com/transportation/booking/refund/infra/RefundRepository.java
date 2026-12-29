package com.transportation.booking.refund.infra;

import com.transportation.booking.order.api.BookingResponse.Refund;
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

    public Optional<Refund> findLatest(UUID bookingId) {
        return jdbc.sql("select status, reason, amount from refund where booking_id = :bookingId"
                        + " order by created_at desc, id limit 1")
                .param("bookingId", bookingId)
                .query((rs, row) -> new Refund(rs.getString("status"), rs.getString("reason"), rs.getLong("amount")))
                .optional();
    }
}
