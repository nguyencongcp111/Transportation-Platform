package com.transportation.booking.inventory.infra;

import com.transportation.booking.inventory.domain.TripSeat;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TripSeatRepository extends JpaRepository<TripSeat, UUID> {

    long countByTripId(UUID tripId);

    /**
     * Free seats per trip, in a single query for the whole batch. A seat is free when AVAILABLE, or HELD by a
     * hold that is no longer ACTIVE or whose deadline has passed (design §6.3); {@code now} comes from the
     * application's Clock, never the database's now().
     */
    @Query(value = "select s.trip_id as tripId, count(*) as seats"
            + " from trip_seat s left join inventory_hold h on h.id = s.inventory_hold_id"
            + " where s.trip_id in (:tripIds)"
            + " and (s.status = 'AVAILABLE'"
            + " or (s.status = 'HELD' and (h.id is null or h.status <> 'ACTIVE' or h.expires_at <= :now)))"
            + " group by s.trip_id", nativeQuery = true)
    List<TripSeatCount> countFreeByTripIdIn(@Param("tripIds") Collection<UUID> tripIds, @Param("now") Instant now);

    /**
     * Every seat of one trip in layout order, with the status a customer sees (design §8.3): SOLD stays SOLD,
     * HELD only while its hold is ACTIVE and not yet expired, everything else is AVAILABLE.
     */
    @Query(value = "select s.id as tripSeatId, s.seat_code as seatCode, s.deck as deck, s.row_no as rowNo,"
            + " s.col_no as colNo, s.seat_class_id as seatClassId, s.seat_class_name as seatClassName,"
            + " s.price as price,"
            + " case when s.status = 'SOLD' then 'SOLD'"
            + " when s.status = 'HELD' and h.status = 'ACTIVE' and h.expires_at > :now then 'HELD'"
            + " else 'AVAILABLE' end as displayStatus"
            + " from trip_seat s left join inventory_hold h on h.id = s.inventory_hold_id"
            + " where s.trip_id = :tripId"
            + " order by s.deck, s.row_no, s.col_no", nativeQuery = true)
    List<SeatMapRow> findSeatMap(@Param("tripId") UUID tripId, @Param("now") Instant now);

    interface SeatMapRow {
        UUID getTripSeatId();

        String getSeatCode();

        int getDeck();

        int getRowNo();

        int getColNo();

        UUID getSeatClassId();

        String getSeatClassName();

        long getPrice();

        String getDisplayStatus();
    }

    interface TripSeatCount {
        UUID getTripId();

        long getSeats();
    }
}
