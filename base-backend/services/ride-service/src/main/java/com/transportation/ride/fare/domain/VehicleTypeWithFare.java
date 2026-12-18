package com.transportation.ride.fare.domain;

/** A vehicle type with its current (highest-version) fare rule. */
public record VehicleTypeWithFare(TaxiVehicleType type, FareRule currentFare) {
}
