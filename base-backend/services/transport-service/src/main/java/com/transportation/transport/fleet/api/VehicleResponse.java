package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleStatus;
import java.util.UUID;

/** {@code plate} is as the provider wrote it; {@code inUse}: a trip with this vehicle is on sale (plan C5). */
public record VehicleResponse(UUID vehicleId, String plate, VehicleStatus status, boolean inUse,
        VehicleTypeResponse vehicleType, SeatLayoutSummary layout) {
}
