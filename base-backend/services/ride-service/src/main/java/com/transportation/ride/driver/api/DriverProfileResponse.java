package com.transportation.ride.driver.api;

import com.transportation.ride.driver.domain.Driver;
import com.transportation.ride.driver.domain.DriverAvailability;
import com.transportation.ride.driver.domain.DriverProfile;
import com.transportation.ride.driver.domain.DriverStatus;
import java.time.Instant;
import java.util.UUID;

public record DriverProfileResponse(UUID driverId, String fullName, String phone, String licenseNumber,
        DriverStatus status, String rejectionReason, DriverAvailability availability, Instant submittedAt,
        Instant reviewedAt, VehicleResponse vehicle, long version) {

    public static DriverProfileResponse from(DriverProfile profile) {
        Driver d = profile.driver();
        VehicleResponse vehicle = new VehicleResponse(profile.vehicle().getPlateDisplay(),
                profile.vehicle().getMakeModel(), profile.vehicle().getColor(), profile.vehicleType().getCode(),
                profile.vehicleType().getName());
        return new DriverProfileResponse(d.getId(), d.getFullName(), d.getPhone(), d.getLicenseNumber(),
                d.getStatus(), d.getRejectionReason(), d.getAvailability(), d.getSubmittedAt(), d.getReviewedAt(),
                vehicle, d.getVersion());
    }
}
