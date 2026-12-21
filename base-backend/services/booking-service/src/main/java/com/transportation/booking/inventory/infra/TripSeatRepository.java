package com.transportation.booking.inventory.infra;

import com.transportation.booking.inventory.domain.TripSeat;
import com.transportation.booking.inventory.domain.TripSeatStatus;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TripSeatRepository extends JpaRepository<TripSeat, UUID> {

    long countByTripId(UUID tripId);

    /** Seat counts per trip for one status, in a single query for the whole batch. */
    @Query("select s.tripId as tripId, count(s) as seats from TripSeat s"
            + " where s.tripId in :tripIds and s.status = :status group by s.tripId")
    List<TripSeatCount> countByTripIdInAndStatus(@Param("tripIds") Collection<UUID> tripIds,
            @Param("status") TripSeatStatus status);

    interface TripSeatCount {
        UUID getTripId();

        long getSeats();
    }
}
