package com.transportation.booking.inventory;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Puts seats of an opened trip into a held or sold state straight in the database, until the hold API
 * exists (Sprint 2 day 7). Seats are found by their code within the trip.
 */
final class SeatHolds {

    private SeatHolds() {
    }

    /** Inserts one hold for a random customer and points the given seats at it as HELD. */
    static UUID hold(JdbcTemplate jdbc, UUID tripId, Instant expiresAt, String status, String... seatCodes) {
        UUID holdId = UUID.randomUUID();
        jdbc.update("insert into inventory_hold (id, trip_id, user_id, status, expires_at, seat_count, created_at)"
                        + " values (?, ?, ?, ?, ?, ?, ?)",
                holdId, tripId, UUID.randomUUID(), status, Timestamp.from(expiresAt), seatCodes.length,
                Timestamp.from(expiresAt.minusSeconds(600)));
        for (String code : seatCodes) {
            jdbc.update("update trip_seat set status = 'HELD', inventory_hold_id = ? where trip_id = ? and seat_code = ?",
                    holdId, tripId, code);
        }
        return holdId;
    }

    static void sell(JdbcTemplate jdbc, UUID tripId, String... seatCodes) {
        for (String code : seatCodes) {
            jdbc.update("update trip_seat set status = 'SOLD' where trip_id = ? and seat_code = ?", tripId, code);
        }
    }
}
