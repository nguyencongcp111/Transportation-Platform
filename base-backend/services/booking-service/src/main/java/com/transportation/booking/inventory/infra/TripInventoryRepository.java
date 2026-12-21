package com.transportation.booking.inventory.infra;

import com.transportation.booking.inventory.domain.TripInventory;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TripInventoryRepository extends JpaRepository<TripInventory, UUID> {
}
