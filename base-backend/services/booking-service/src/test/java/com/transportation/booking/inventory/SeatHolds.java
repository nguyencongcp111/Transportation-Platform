package com.transportation.booking.inventory;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Puts seats of an opened trip into a held or sold state straight in the database, for holds the API
 * cannot make (already expired, released). Seats are found by their code within the trip.
 */
public final class SeatHolds {

    private SeatHolds() {
    }

    /** Inserts one hold for a random customer and points the given seats at it as HELD. */
    public static UUID hold(JdbcTemplate jdbc, UUID tripId, Instant expiresAt, String status, String... seatCodes) {
        return hold(jdbc, tripId, UUID.randomUUID(), expiresAt, status, seatCodes);
    }

    /** The same for a given customer. */
    public static UUID hold(JdbcTemplate jdbc, UUID tripId, UUID userId, Instant expiresAt, String status,
            String... seatCodes) {
        UUID holdId = UUID.randomUUID();
        jdbc.update("insert into inventory_hold (id, trip_id, user_id, status, expires_at, seat_count, created_at)"
                        + " values (?, ?, ?, ?, ?, ?, ?)",
                holdId, tripId, userId, status, Timestamp.from(expiresAt), Math.max(1, seatCodes.length),
                Timestamp.from(expiresAt.minusSeconds(600)));
        for (String code : seatCodes) {
            jdbc.update("update trip_seat set status = 'HELD', inventory_hold_id = ? where trip_id = ? and seat_code = ?",
                    holdId, tripId, code);
        }
        return holdId;
    }

    public static void sell(JdbcTemplate jdbc, UUID tripId, String... seatCodes) {
        for (String code : seatCodes) {
            jdbc.update("update trip_seat set status = 'SOLD' where trip_id = ? and seat_code = ?", tripId, code);
        }
    }
}
