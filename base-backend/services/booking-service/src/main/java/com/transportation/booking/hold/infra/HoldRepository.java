package com.transportation.booking.hold.infra;

import com.transportation.booking.hold.api.HoldResponse.Seat;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * SQL for seat holds. Every state change is a conditional statement, and seats are always locked in id order
 * by {@link #lockSeats} before they are changed (design §9.1). Callers own the transaction.
 */
@Repository
public class HoldRepository {

    /** A seat that could not be held; the code is null when the trip has no such seat. */
    public record UnavailableSeat(UUID tripSeatId, String seatCode) {
    }

    public record HoldRow(UUID id, UUID tripId, String status, Instant expiresAt) {

        public boolean isLive(Instant now) {
            return "ACTIVE".equals(status) && now.isBefore(expiresAt);
        }
    }

    private static final String HOLD_COLUMNS = "select id, trip_id, status, expires_at from inventory_hold";

    private static final RowMapper<HoldRow> HOLD = (rs, row) -> new HoldRow(rs.getObject("id", UUID.class),
            rs.getObject("trip_id", UUID.class), rs.getString("status"),
            rs.getObject("expires_at", OffsetDateTime.class).toInstant());

    private final JdbcClient jdbc;

    public HoldRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Makes requests of one customer for one trip wait for each other (a double click, two tabs), so they never
     * meet on the one-ACTIVE-hold unique index. Released when the transaction ends.
     */
    public void serializeCustomer(UUID userId, UUID tripId) {
        jdbc.sql("select pg_advisory_xact_lock(hashtextextended(:key, 0))")
                .param("key", "hold:" + userId + ":" + tripId)
                .query((rs, row) -> 0).single();
    }

    /** The customer's hold with this id, whatever its state; empty when it is someone else's. */
    public Optional<HoldRow> findOwned(UUID holdId, UUID userId) {
        return jdbc.sql(HOLD_COLUMNS + " where id = :id and user_id = :userId")
                .param("id", holdId).param("userId", userId).query(HOLD).optional();
    }

    public Optional<HoldRow> findLive(UUID userId, UUID tripId, Instant now) {
        return jdbc.sql(HOLD_COLUMNS + " where user_id = :userId and trip_id = :tripId and status = 'ACTIVE'"
                        + " and expires_at > :now")
                .param("userId", userId).param("tripId", tripId).param("now", utc(now)).query(HOLD).optional();
    }

    /**
     * ACTIVE holds whose deadline has passed, oldest first. A hold behind a booking that waits for payment ends
     * with that booking, whose lock comes first (design §9.1).
     */
    public List<HoldRow> findDue(Instant now, int limit) {
        return jdbc.sql(HOLD_COLUMNS + " where status = 'ACTIVE' and expires_at <= :now and not exists"
                        + " (select 1 from booking b where b.inventory_hold_id = inventory_hold.id"
                        + " and b.status = 'PENDING_PAYMENT')"
                        + " order by expires_at limit :limit")
                .param("now", utc(now)).param("limit", limit).query(HOLD).list();
    }

    public HoldRow lockHold(UUID holdId) {
        return jdbc.sql(HOLD_COLUMNS + " where id = :id for update").param("id", holdId).query(HOLD).single();
    }

    /** ACTIVE → RELEASED for one hold; false when it was not ACTIVE any more. */
    public boolean release(UUID holdId) {
        return jdbc.sql("update inventory_hold set status = 'RELEASED' where id = :id and status = 'ACTIVE'")
                .param("id", holdId).update() == 1;
    }

    /** ACTIVE → EXPIRED for one overdue hold; false when someone else ended it first. */
    public boolean expire(UUID holdId, Instant now) {
        return jdbc.sql("update inventory_hold set status = 'EXPIRED'"
                        + " where id = :id and status = 'ACTIVE' and expires_at <= :now")
                .param("id", holdId).param("now", utc(now)).update() == 1;
    }

    /** The booking was paid: ACTIVE → CONVERTED, and every seat of the hold is sold. */
    public void convert(UUID holdId) {
        int converted = jdbc.sql("update inventory_hold set status = 'CONVERTED' where id = :id and status = 'ACTIVE'")
                .param("id", holdId).update();
        if (converted != 1) {
            throw new IllegalStateException("Hold " + holdId + " is not active any more");
        }
        jdbc.sql("update trip_seat set status = 'SOLD', version = version + 1"
                        + " where inventory_hold_id = :holdId and status = 'HELD'")
                .param("holdId", holdId).update();
    }

    public void setSeatCount(UUID holdId, int seatCount) {
        jdbc.sql("update inventory_hold set seat_count = :seatCount where id = :id")
                .param("seatCount", seatCount).param("id", holdId).update();
    }

    /** ACTIVE → RELEASED for the customer's hold on this trip, live or already past its deadline. */
    public Optional<UUID> releaseActive(UUID userId, UUID tripId) {
        return jdbc.sql("update inventory_hold set status = 'RELEASED'"
                        + " where user_id = :userId and trip_id = :tripId and status = 'ACTIVE' returning id")
                .param("userId", userId).param("tripId", tripId)
                .query(UUID.class).optional();
    }

    /**
     * Locks the given seats of the trip plus those of {@code holdId} (may be null), in id order. It must be its
     * own statement: the statement that follows then sees the holds committed by whoever had the seats locked.
     * A single conditional UPDATE would re-read the seat but judge the other hold by its older snapshot.
     */
    public void lockSeats(UUID tripId, Collection<UUID> seatIds, UUID holdId) {
        jdbc.sql("select id from trip_seat where trip_id = :tripId"
                        + " and (id = any(:seatIds) or inventory_hold_id = cast(:holdId as uuid))"
                        + " order by id for update")
                .param("tripId", tripId).param("seatIds", seatIds.toArray(UUID[]::new)).param("holdId", holdId)
                .query(UUID.class).list();
    }

    /** Frees every seat that still belongs to the hold; a seat someone else took over is left alone. */
    public void freeSeats(UUID holdId) {
        jdbc.sql("update trip_seat set status = 'AVAILABLE', inventory_hold_id = null, version = version + 1"
                        + " where inventory_hold_id = :holdId and status = 'HELD'")
                .param("holdId", holdId).update();
    }

    /** Frees only these seats of the hold. */
    public void freeSeats(UUID holdId, Collection<UUID> seatIds) {
        jdbc.sql("update trip_seat set status = 'AVAILABLE', inventory_hold_id = null, version = version + 1"
                        + " where inventory_hold_id = :holdId and status = 'HELD' and id = any(:seatIds)")
                .param("holdId", holdId).param("seatIds", seatIds.toArray(UUID[]::new)).update();
    }

    public void insert(UUID holdId, UUID tripId, UUID userId, Instant expiresAt, int seatCount, Instant now) {
        jdbc.sql("insert into inventory_hold (id, trip_id, user_id, status, expires_at, seat_count, created_at)"
                        + " values (:id, :tripId, :userId, 'ACTIVE', :expiresAt, :seatCount, :now)")
                .param("id", holdId).param("tripId", tripId).param("userId", userId)
                .param("expiresAt", utc(expiresAt)).param("seatCount", seatCount).param("now", utc(now))
                .update();
    }

    /** Holds those of the seats that are free: AVAILABLE, or HELD by a hold that no longer counts (§6.3). */
    public void takeFreeSeats(UUID holdId, UUID tripId, Collection<UUID> seatIds, Instant now) {
        jdbc.sql("update trip_seat s set status = 'HELD', inventory_hold_id = :holdId, version = version + 1"
                        + " where s.trip_id = :tripId and s.id = any(:seatIds) and (s.status = 'AVAILABLE'"
                        + " or (s.status = 'HELD' and not exists (select 1 from inventory_hold h"
                        + " where h.id = s.inventory_hold_id and h.status = 'ACTIVE' and h.expires_at > :now)))")
                .param("holdId", holdId).param("tripId", tripId).param("seatIds", seatIds.toArray(UUID[]::new))
                .param("now", utc(now))
                .update();
    }

    /** Of the requested seats, those the hold did not get, in layout order; unknown ids last. */
    public List<UnavailableSeat> missingFrom(UUID holdId, UUID tripId, Collection<UUID> seatIds) {
        return jdbc.sql("select r.id, s.seat_code from unnest(:seatIds) as r(id)"
                        + " left join trip_seat s on s.id = r.id and s.trip_id = :tripId"
                        + " where s.id is null or s.inventory_hold_id is distinct from :holdId"
                        + " order by s.deck, s.row_no, s.col_no")
                .param("seatIds", seatIds.toArray(UUID[]::new)).param("tripId", tripId).param("holdId", holdId)
                .query((rs, row) -> new UnavailableSeat(rs.getObject("id", UUID.class), rs.getString("seat_code")))
                .list();
    }

    public List<Seat> seatsOf(UUID holdId) {
        return jdbc.sql("select id, seat_code, seat_class_name, price from trip_seat"
                        + " where inventory_hold_id = :holdId and status = 'HELD' order by deck, row_no, col_no")
                .param("holdId", holdId)
                .query((rs, row) -> new Seat(rs.getObject("id", UUID.class), rs.getString("seat_code"),
                        rs.getString("seat_class_name"), rs.getLong("price")))
                .list();
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
