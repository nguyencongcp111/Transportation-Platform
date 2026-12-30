package com.transportation.booking.order.infra;

import com.transportation.booking.order.api.BookingResponse.Item;
import com.transportation.booking.order.api.BookingResponse.Refund;
import com.transportation.booking.order.api.BookingResponse.Stop;
import com.transportation.booking.order.api.BookingSummary;
import com.transportation.booking.order.domain.BookingGroup;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** SQL for bookings. State changes are conditional statements; callers own the transaction and the lock order. */
@Repository
public class BookingRepository {

    public record BookingRow(UUID id, String code, UUID userId, UUID tripId, UUID providerId, UUID holdId,
            Instant departureTime, Stop pickup, Stop dropoff, long subtotal, long discountAmount, long totalAmount,
            String status, Instant expiresAt, Instant createdAt, Instant confirmedAt) {

        public static final String PENDING_PAYMENT = "PENDING_PAYMENT";
        public static final String CONFIRMED = "CONFIRMED";
        public static final String EXPIRED = "EXPIRED";
        public static final String CANCELLED = "CANCELLED";

        /** Waiting for payment, with the seats still held. */
        public boolean isPayable(Instant now) {
            return PENDING_PAYMENT.equals(status) && now.isBefore(expiresAt);
        }

        /** The status that counts: an overdue booking is EXPIRED whether or not the expiry job has run. */
        public String statusAt(Instant now) {
            return PENDING_PAYMENT.equals(status) && !isPayable(now) ? EXPIRED : status;
        }
    }

    private static final String COLUMNS = "select * from booking";

    private static final RowMapper<BookingRow> BOOKING = (rs, row) -> new BookingRow(rs.getObject("id", UUID.class),
            rs.getString("booking_code"), rs.getObject("user_id", UUID.class), rs.getObject("trip_id", UUID.class),
            rs.getObject("provider_id", UUID.class), rs.getObject("inventory_hold_id", UUID.class),
            instant(rs, "departure_time"),
            new Stop(rs.getObject("pickup_stop_id", UUID.class), rs.getString("pickup_stop_name"),
                    instant(rs, "pickup_time")),
            new Stop(rs.getObject("dropoff_stop_id", UUID.class), rs.getString("dropoff_stop_name"),
                    instant(rs, "dropoff_time")),
            rs.getLong("subtotal"), rs.getLong("discount_amount"), rs.getLong("total_amount"),
            rs.getString("status"), instant(rs, "expires_at"), instant(rs, "created_at"),
            instant(rs, "confirmed_at"));

    private final JdbcClient jdbc;

    public BookingRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<BookingRow> findByKey(UUID userId, UUID idempotencyKey) {
        return jdbc.sql(COLUMNS + " where user_id = :userId and idempotency_key = :key")
                .param("userId", userId).param("key", idempotencyKey).query(BOOKING).optional();
    }

    /** The customer's booking with this id, whatever its state; empty when it is someone else's. */
    public Optional<BookingRow> findOwned(UUID bookingId, UUID userId) {
        return jdbc.sql(COLUMNS + " where id = :id and user_id = :userId")
                .param("id", bookingId).param("userId", userId).query(BOOKING).optional();
    }

    /** One page of the customer's bookings, with their seats and latest refund. */
    public List<BookingSummary> findPage(UUID userId, BookingGroup group, Instant now, int page, int size) {
        return jdbc.sql("""
                        select b.*, r.status as refund_status, r.reason as refund_reason, r.amount as refund_amount,
                            array(select i.seat_code from booking_item i join trip_seat s on s.id = i.trip_seat_id
                                where i.booking_id = b.id order by s.deck, s.row_no, s.col_no) as seat_codes
                        from booking b
                        left join lateral (select status, reason, amount from refund where booking_id = b.id
                            order by created_at desc, id limit 1) r on true
                        where b.user_id = :userId and %s
                        order by %s, b.id limit :size offset :offset""".formatted(within(group), order(group)))
                .param("userId", userId).param("now", utc(now)).param("size", size)
                .param("offset", (long) page * size)
                .query((rs, row) -> summary(rs, BOOKING.mapRow(rs, row), now))
                .list();
    }

    public long count(UUID userId, BookingGroup group, Instant now) {
        return jdbc.sql("select count(*) from booking b where b.user_id = :userId and " + within(group))
                .param("userId", userId).param("now", utc(now)).query(Long.class).single();
    }

    /** Together the groups cover every booking once; overdue ones have ended, see {@link BookingRow#statusAt}. */
    private static String within(BookingGroup group) {
        return switch (group) {
            case UPCOMING -> "(b.status = 'PENDING_PAYMENT' and b.expires_at > :now"
                    + " or b.status = 'CONFIRMED' and b.dropoff_time > :now)";
            case PAST -> "b.status = 'CONFIRMED' and b.dropoff_time <= :now";
            case ENDED -> "(b.status in ('CANCELLED', 'EXPIRED')"
                    + " or b.status = 'PENDING_PAYMENT' and b.expires_at <= :now)";
        };
    }

    private static String order(BookingGroup group) {
        return switch (group) {
            case UPCOMING -> "b.status = 'PENDING_PAYMENT' desc, b.pickup_time";
            case PAST -> "b.pickup_time desc";
            case ENDED -> "b.created_at desc";
        };
    }

    private static BookingSummary summary(ResultSet rs, BookingRow booking, Instant now) throws SQLException {
        String refundStatus = rs.getString("refund_status");
        return new BookingSummary(booking.id(), booking.code(), booking.statusAt(now), booking.pickup(),
                booking.dropoff(), List.of((String[]) rs.getArray("seat_codes").getArray()), booking.totalAmount(),
                booking.createdAt(), refundStatus == null ? null
                        : new Refund(refundStatus, rs.getString("refund_reason"), rs.getLong("refund_amount")));
    }

    /** {@link #findOwned}, locked until the transaction ends. */
    public Optional<BookingRow> lockOwned(UUID bookingId, UUID userId) {
        return jdbc.sql(COLUMNS + " where id = :id and user_id = :userId for update")
                .param("id", bookingId).param("userId", userId).query(BOOKING).optional();
    }

    /** The trip never changes, so it can be read before the locks. */
    public UUID tripOf(UUID bookingId) {
        return jdbc.sql("select trip_id from booking where id = :id").param("id", bookingId)
                .query(UUID.class).single();
    }

    public BookingRow lock(UUID bookingId) {
        return jdbc.sql(COLUMNS + " where id = :id for update").param("id", bookingId).query(BOOKING).single();
    }

    /** The customer's booking on this trip that still waits for payment; an overdue one does not count. */
    public Optional<UUID> findPending(UUID userId, UUID tripId, Instant now) {
        return jdbc.sql("select id from booking where user_id = :userId and trip_id = :tripId"
                        + " and status = 'PENDING_PAYMENT' and expires_at > :now")
                .param("userId", userId).param("tripId", tripId).param("now", utc(now))
                .query(UUID.class).optional();
    }

    /** Bookings still waiting for payment although their deadline has passed, oldest first. */
    public List<BookingRow> findDue(Instant now, int limit) {
        return jdbc.sql(COLUMNS + " where status = 'PENDING_PAYMENT' and expires_at <= :now"
                        + " order by expires_at limit :limit")
                .param("now", utc(now)).param("limit", limit).query(BOOKING).list();
    }

    /** Locks an overdue booking; false when it is not overdue any more or someone else has it locked. */
    public boolean lockDue(UUID bookingId, Instant now) {
        return jdbc.sql("select id from booking where id = :id and status = 'PENDING_PAYMENT'"
                        + " and expires_at <= :now for update skip locked")
                .param("id", bookingId).param("now", utc(now)).query(UUID.class).optional().isPresent();
    }

    /** PENDING_PAYMENT → EXPIRED; false when the booking was not waiting any more. */
    public boolean expire(UUID bookingId) {
        return jdbc.sql("update booking set status = 'EXPIRED' where id = :id and status = 'PENDING_PAYMENT'")
                .param("id", bookingId).update() == 1;
    }

    /** PENDING_PAYMENT → CONFIRMED; the caller has the booking locked and checked. */
    public void confirm(UUID bookingId, Instant now) {
        mustChange(1, jdbc.sql("update booking set status = 'CONFIRMED', confirmed_at = :now"
                        + " where id = :id and status = 'PENDING_PAYMENT'")
                .param("now", utc(now)).param("id", bookingId).update());
    }

    public void giveTicket(UUID bookingId, UUID tripSeatId, String ticketCode) {
        mustChange(1, jdbc.sql("update booking_item set ticket_code = :code"
                        + " where booking_id = :bookingId and trip_seat_id = :seatId and ticket_code is null")
                .param("code", ticketCode).param("bookingId", bookingId).param("seatId", tripSeatId).update());
    }

    private static void mustChange(int expected, int changed) {
        if (changed != expected) {
            throw new IllegalStateException("Expected to change " + expected + " rows, but changed " + changed);
        }
    }

    public void insert(BookingRow booking, UUID idempotencyKey, List<Item> items) {
        jdbc.sql("""
                        insert into booking (id, booking_code, user_id, trip_id, provider_id, inventory_hold_id,
                            departure_time, pickup_stop_id, pickup_stop_name, pickup_time, dropoff_stop_id,
                            dropoff_stop_name, dropoff_time, subtotal, discount_amount, total_amount, status,
                            expires_at, idempotency_key, created_at)
                        values (:id, :code, :userId, :tripId, :providerId, :holdId, :departureTime, :pickupId,
                            :pickupName, :pickupTime, :dropoffId, :dropoffName, :dropoffTime, :subtotal, :discount,
                            :total, :status, :expiresAt, :key, :createdAt)""")
                .param("id", booking.id()).param("code", booking.code()).param("userId", booking.userId())
                .param("tripId", booking.tripId()).param("providerId", booking.providerId())
                .param("holdId", booking.holdId()).param("departureTime", utc(booking.departureTime()))
                .param("pickupId", booking.pickup().stopId()).param("pickupName", booking.pickup().name())
                .param("pickupTime", utc(booking.pickup().time())).param("dropoffId", booking.dropoff().stopId())
                .param("dropoffName", booking.dropoff().name()).param("dropoffTime", utc(booking.dropoff().time()))
                .param("subtotal", booking.subtotal()).param("discount", booking.discountAmount())
                .param("total", booking.totalAmount()).param("status", booking.status())
                .param("expiresAt", utc(booking.expiresAt())).param("key", idempotencyKey)
                .param("createdAt", utc(booking.createdAt()))
                .update();
        for (Item item : items) {
            jdbc.sql("insert into booking_item (id, booking_id, trip_seat_id, seat_code, seat_class_name,"
                            + " passenger_name, passenger_phone, price) values (:id, :bookingId, :seatId, :seatCode,"
                            + " :seatClass, :name, :phone, :price)")
                    .param("id", UUID.randomUUID()).param("bookingId", booking.id())
                    .param("seatId", item.tripSeatId()).param("seatCode", item.seatCode())
                    .param("seatClass", item.seatClassName()).param("name", item.passengerName())
                    .param("phone", item.passengerPhone()).param("price", item.price())
                    .update();
        }
    }

    public List<Item> itemsOf(UUID bookingId) {
        return jdbc.sql("select i.* from booking_item i join trip_seat s on s.id = i.trip_seat_id"
                        + " where i.booking_id = :bookingId order by s.deck, s.row_no, s.col_no")
                .param("bookingId", bookingId)
                .query((rs, row) -> new Item(rs.getObject("trip_seat_id", UUID.class), rs.getString("seat_code"),
                        rs.getString("seat_class_name"), rs.getString("passenger_name"),
                        rs.getString("passenger_phone"), rs.getLong("price"), rs.getString("ticket_code")))
                .list();
    }

    /** {@code from} is null for a new booking; actor is CUSTOMER, SYSTEM or PAYMENT_GATEWAY. */
    public void addHistory(UUID bookingId, String from, String to, String reason, String actor, Instant now) {
        jdbc.sql("insert into booking_status_history (booking_id, from_status, to_status, reason, actor, occurred_at)"
                        + " values (:bookingId, :from, :to, :reason, :actor, :now)")
                .param("bookingId", bookingId).param("from", from).param("to", to).param("reason", reason)
                .param("actor", actor).param("now", utc(now))
                .update();
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
