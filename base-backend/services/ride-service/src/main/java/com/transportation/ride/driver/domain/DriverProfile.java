package com.transportation.ride.driver.domain;

import com.transportation.ride.fare.domain.TaxiVehicleType;

/** A driver with the declared vehicle and its standard type, as returned by the driver APIs. */
public record DriverProfile(Driver driver, DriverVehicle vehicle, TaxiVehicleType vehicleType) {
}
