package com.transportation.ride.driver.api;

public record VehicleResponse(String plateNumber, String makeModel, String color, String vehicleTypeCode,
        String vehicleTypeName) {
}
