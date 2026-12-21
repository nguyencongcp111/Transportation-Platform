package com.transportation.ride.fare.infra;

import com.transportation.ride.fare.domain.FareRule;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface FareRuleRepository extends JpaRepository<FareRule, UUID> {

    Optional<FareRule> findFirstByVehicleTypeIdOrderByVersionDesc(UUID vehicleTypeId);

    List<FareRule> findAllByVehicleTypeIdOrderByVersionDesc(UUID vehicleTypeId);

    @Query("select coalesce(max(f.version), 0) from FareRule f where f.vehicleTypeId = :vehicleTypeId")
    int maxVersion(UUID vehicleTypeId);
}
