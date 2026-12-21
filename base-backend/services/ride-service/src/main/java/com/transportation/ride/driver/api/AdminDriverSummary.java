package com.transportation.ride.driver.api;

import com.transportation.ride.driver.domain.DriverProfile;
import com.transportation.ride.driver.domain.DriverStatus;
import java.time.Instant;
import java.util.UUID;

public record AdminDriverSummary(UUID driverId, String fullName, String phone, DriverStatus status,
        String plateNumber, String vehicleTypeCode, Instant submittedAt) {

    public static AdminDriverSummary from(DriverProfile profile) {
        return new AdminDriverSummary(profile.driver().getId(), profile.driver().getFullName(),
                profile.driver().getPhone(), profile.driver().getStatus(), profile.vehicle().getPlateDisplay(),
                profile.vehicleType().getCode(), profile.driver().getSubmittedAt());
    }
}
