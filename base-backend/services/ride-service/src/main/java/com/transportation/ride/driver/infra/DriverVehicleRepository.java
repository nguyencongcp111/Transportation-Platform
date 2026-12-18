package com.transportation.ride.driver.infra;

import com.transportation.ride.driver.domain.DriverVehicle;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DriverVehicleRepository extends JpaRepository<DriverVehicle, UUID> {

    Optional<DriverVehicle> findByDriverId(UUID driverId);

    boolean existsByPlateNormalizedAndDriverIdNot(String plateNormalized, UUID driverId);

    boolean existsByPlateNormalized(String plateNormalized);
}
