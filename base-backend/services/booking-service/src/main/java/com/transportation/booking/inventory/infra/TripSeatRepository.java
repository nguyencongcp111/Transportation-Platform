package com.transportation.booking.inventory.infra;

import com.transportation.booking.inventory.domain.TripSeat;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TripSeatRepository extends JpaRepository<TripSeat, UUID> {

    long countByTripId(UUID tripId);
}
