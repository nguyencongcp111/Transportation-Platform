package com.transportation.ride.fare.domain;

import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.fare.FareErrorCodes;
import com.transportation.ride.fare.api.NewFareRuleRequest;
import com.transportation.ride.fare.infra.FareRuleRepository;
import com.transportation.ride.fare.infra.TaxiVehicleTypeRepository;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Standard taxi vehicle types and their versioned fares (ADR-003 §6). */
@Service
public class FareService {

    private final TaxiVehicleTypeRepository types;
    private final FareRuleRepository rules;
    private final Clock clock;

    public FareService(TaxiVehicleTypeRepository types, FareRuleRepository rules, Clock clock) {
        this.types = types;
        this.rules = rules;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<VehicleTypeWithFare> activeTypes() {
        return types.findAllByActiveTrueOrderByCode().stream()
                .map(type -> new VehicleTypeWithFare(type, current(type.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public TaxiVehicleType activeType(String code) {
        return types.findByCodeAndActiveTrue(code).orElseThrow(FareService::typeNotFound);
    }

    @Transactional(readOnly = true)
    public FareRule currentFare(String code) {
        return current(activeType(code).getId());
    }

    @Transactional(readOnly = true)
    public List<FareRule> history(String code) {
        return rules.findAllByVehicleTypeIdOrderByVersionDesc(activeType(code).getId());
    }

    /** Adds the next version, effective now. A concurrent addition of the same version loses with a conflict. */
    @Transactional
    public FareRule addVersion(String code, NewFareRuleRequest request, UUID adminId) {
        TaxiVehicleType type = activeType(code);
        FareRule rule = FareRule.create(type.getId(), rules.maxVersion(type.getId()) + 1, request.baseFare(),
                request.pricePerKm(), request.pricePerMinute(), request.minimumFare(), adminId, clock.instant());
        try {
            return rules.saveAndFlush(rule);
        } catch (DataIntegrityViolationException concurrentChange) {
            throw new ApiException(HttpStatus.CONFLICT, FareErrorCodes.FARE_RULE_CONFLICT,
                    "The fare was changed by someone else; reload and try again.");
        }
    }

    private FareRule current(UUID vehicleTypeId) {
        return rules.findFirstByVehicleTypeIdOrderByVersionDesc(vehicleTypeId)
                .orElseThrow(() -> new IllegalStateException("Vehicle type without fare rule: " + vehicleTypeId));
    }

    static ApiException typeNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, FareErrorCodes.VEHICLE_TYPE_NOT_FOUND,
                "Vehicle type not found.");
    }
}
