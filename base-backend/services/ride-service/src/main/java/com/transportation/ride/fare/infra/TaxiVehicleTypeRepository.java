package com.transportation.ride.fare.infra;

import com.transportation.ride.fare.domain.TaxiVehicleType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TaxiVehicleTypeRepository extends JpaRepository<TaxiVehicleType, UUID> {

    Optional<TaxiVehicleType> findByCodeAndActiveTrue(String code);

    List<TaxiVehicleType> findAllByActiveTrueOrderByCode();
}
