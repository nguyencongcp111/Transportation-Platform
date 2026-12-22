package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleCategory;
import java.util.UUID;

public record VehicleTypeResponse(UUID vehicleTypeId, String name, VehicleCategory category) {
}
