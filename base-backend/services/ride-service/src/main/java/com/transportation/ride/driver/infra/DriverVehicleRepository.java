package com.transportation.ride.driver.infra;

import com.transportation.ride.driver.domain.DriverStatus;
import com.transportation.ride.driver.domain.DriverVehicle;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DriverVehicleRepository extends JpaRepository<DriverVehicle, UUID> {

    Optional<DriverVehicle> findByDriverId(UUID driverId);

    boolean existsByPlateNormalizedAndDriverIdNot(String plateNormalized, UUID driverId);

    boolean existsByPlateNormalized(String plateNormalized);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update DriverVehicle v set v.status = :status, v.updatedAt = :at where v.driverId = :driverId")
    int changeStatus(UUID driverId, DriverStatus status, Instant at);
}
