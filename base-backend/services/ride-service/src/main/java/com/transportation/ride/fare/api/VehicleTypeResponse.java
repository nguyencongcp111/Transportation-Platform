package com.transportation.ride.fare.api;

import com.transportation.ride.fare.domain.VehicleTypeWithFare;

public record VehicleTypeResponse(String code, String name, int seatCount, FareRuleResponse currentFare) {

    public static VehicleTypeResponse from(VehicleTypeWithFare value) {
        return new VehicleTypeResponse(value.type().getCode(), value.type().getName(), value.type().getSeatCount(),
                FareRuleResponse.from(value.currentFare()));
    }
}
