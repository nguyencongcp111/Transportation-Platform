package com.transportation.transport.fleet.domain;

import com.transportation.transport.fleet.FleetErrorCodes;
import com.transportation.transport.fleet.api.VehicleTypeRequest;
import com.transportation.transport.fleet.api.VehicleTypeResponse;
import com.transportation.transport.fleet.infra.VehicleTypeQueries;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Plan C8. */
@Service
public class VehicleTypeService {

    private final VehicleTypeQueries types;
    private final Clock clock;

    public VehicleTypeService(VehicleTypeQueries types, Clock clock) {
        this.types = types;
        this.clock = clock;
    }

    public List<VehicleTypeResponse> list(UUID providerId) {
        return types.list(providerId);
    }

    @Transactional
    public VehicleTypeResponse create(UUID providerId, VehicleTypeRequest request) {
        UUID id = UUID.randomUUID();
        try {
            types.insert(providerId, id, request.name().trim(), request.category(), clock.instant());
        } catch (DuplicateKeyException taken) {
            throw nameTaken();
        }
        return types.find(providerId, id).orElseThrow();
    }

    @Transactional
    public VehicleTypeResponse update(UUID providerId, UUID id, VehicleTypeRequest request) {
        int changed;
        try {
            changed = types.update(providerId, id, request.name().trim(), request.category(), clock.instant());
        } catch (DuplicateKeyException taken) {
            throw nameTaken();
        }
        if (changed == 0) {
            throw FleetErrors.notFound(FleetErrorCodes.VEHICLE_TYPE_NOT_FOUND, "Vehicle type not found.");
        }
        return types.find(providerId, id).orElseThrow();
    }

    private static RuntimeException nameTaken() {
        return FleetErrors.conflict(FleetErrorCodes.VEHICLE_TYPE_NAME_TAKEN, "A vehicle type with this name exists.");
    }
}
