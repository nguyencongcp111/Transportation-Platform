package com.transportation.booking.inventory.infra;

import com.transportation.booking.inventory.domain.TripInventory;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface TripInventoryRepository extends JpaRepository<TripInventory, UUID> {

    /** The trip-level lock taken first by every inventory operation (design §9.1). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from TripInventory i where i.tripId = :tripId")
    Optional<TripInventory> lockByTripId(UUID tripId);
}
