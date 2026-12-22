package com.transportation.transport.fleet.domain;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.common.trip.OpenTripQueries;
import com.transportation.transport.fleet.FleetErrorCodes;
import com.transportation.transport.fleet.api.SeatLayoutSummary;
import com.transportation.transport.fleet.api.VehicleRequest;
import com.transportation.transport.fleet.api.VehicleResponse;
import com.transportation.transport.fleet.api.VehicleTypeResponse;
import com.transportation.transport.fleet.infra.SeatLayoutQueries;
import com.transportation.transport.fleet.infra.VehicleQueries;
import com.transportation.transport.fleet.infra.VehicleQueries.VehicleRow;
import com.transportation.transport.fleet.infra.VehicleTypeQueries;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Task 17: a provider's coaches and limousines (plan C5, C6, C11). */
@Service
public class VehicleService {

    private final VehicleQueries vehicles;
    private final VehicleTypeQueries types;
    private final SeatLayoutQueries layouts;
    private final OpenTripQueries openTrips;
    private final Clock clock;

    public VehicleService(VehicleQueries vehicles, VehicleTypeQueries types, SeatLayoutQueries layouts,
            OpenTripQueries openTrips, Clock clock) {
        this.vehicles = vehicles;
        this.types = types;
        this.layouts = layouts;
        this.openTrips = openTrips;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> list(UUID providerId, VehicleStatus status) {
        return vehicles.list(providerId, status).stream().map(v -> response(providerId, v)).toList();
    }

    @Transactional(readOnly = true)
    public VehicleResponse get(UUID providerId, UUID id) {
        return response(providerId, vehicles.find(providerId, id).orElseThrow(VehicleService::notFound));
    }

    @Transactional
    public VehicleResponse create(UUID providerId, VehicleRequest request) {
        String plate = request.plate().trim();
        String normalized = normalize(plate);
        checkReferences(providerId, request);
        UUID id = UUID.randomUUID();
        try {
            vehicles.insert(providerId, id, plate, normalized, request.vehicleTypeId(), request.layoutId(),
                    clock.instant());
        } catch (DuplicateKeyException taken) {
            throw plateTaken();
        }
        return get(providerId, id);
    }

    /** Plate and type can always change; the layout cannot while a trip with this vehicle is on sale (C5). */
    @Transactional
    public VehicleResponse update(UUID providerId, UUID id, VehicleRequest request) {
        VehicleRow current = vehicles.lock(providerId, id).orElseThrow(VehicleService::notFound);
        String plate = request.plate().trim();
        String normalized = normalize(plate);
        checkReferences(providerId, request);
        if (!current.layoutId().equals(request.layoutId()) && openTrips.vehicleHasOpenTrips(id)) {
            throw new ApiException(HttpStatus.CONFLICT, FleetErrorCodes.VEHICLE_IN_USE,
                    "A trip with this vehicle is on sale; its seat layout cannot change.");
        }
        try {
            vehicles.update(id, plate, normalized, request.vehicleTypeId(), request.layoutId(), clock.instant());
        } catch (DuplicateKeyException taken) {
            throw plateTaken();
        }
        return get(providerId, id);
    }

    @Transactional
    public VehicleResponse changeStatus(UUID providerId, UUID id, VehicleStatus status) {
        vehicles.find(providerId, id).orElseThrow(VehicleService::notFound);
        vehicles.changeStatus(id, status, clock.instant());
        return get(providerId, id);
    }

    private void checkReferences(UUID providerId, VehicleRequest request) {
        if (types.find(providerId, request.vehicleTypeId()).isEmpty()) {
            throw FleetErrors.invalidReference(FleetErrorCodes.VEHICLE_TYPE_NOT_FOUND, "vehicleTypeId",
                    "Unknown vehicle type.");
        }
        if (layouts.name(providerId, request.layoutId()).isEmpty()) {
            throw FleetErrors.invalidReference(FleetErrorCodes.SEAT_LAYOUT_NOT_FOUND, "layoutId",
                    "Unknown seat layout.");
        }
    }

    private VehicleResponse response(UUID providerId, VehicleRow v) {
        VehicleTypeResponse type = types.find(providerId, v.vehicleTypeId()).orElseThrow();
        SeatLayoutSummary layout = layouts.summary(providerId, v.layoutId()).orElseThrow();
        return new VehicleResponse(v.id(), v.plate(), v.status(), openTrips.vehicleHasOpenTrips(v.id()), type, layout);
    }

    private static String normalize(String plate) {
        try {
            return PlateNumbers.normalize(plate);
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR,
                    "One or more fields are invalid.").withProperty("errors",
                    List.of(new ValidationError("plate", "Licence plate is not valid.")));
        }
    }

    private static ApiException plateTaken() {
        return new ApiException(HttpStatus.CONFLICT, FleetErrorCodes.PLATE_ALREADY_REGISTERED,
                "The licence plate is already registered.");
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, FleetErrorCodes.VEHICLE_NOT_FOUND, "Vehicle not found.");
    }
}
