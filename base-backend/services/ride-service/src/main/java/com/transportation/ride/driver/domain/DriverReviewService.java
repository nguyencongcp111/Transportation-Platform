package com.transportation.ride.driver.domain;

import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.driver.DriverErrorCodes;
import com.transportation.ride.driver.infra.DriverRepository;
import com.transportation.ride.driver.infra.DriverVehicleRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Administrator review of driver profiles (ADR-003 §5.3). Only a PENDING profile can be reviewed. */
@Service
public class DriverReviewService {

    private final DriverRepository drivers;
    private final DriverVehicleRepository vehicles;
    private final DriverProfileService profiles;
    private final Clock clock;

    public DriverReviewService(DriverRepository drivers, DriverVehicleRepository vehicles,
            DriverProfileService profiles, Clock clock) {
        this.drivers = drivers;
        this.vehicles = vehicles;
        this.profiles = profiles;
        this.clock = clock;
    }

    /** Profiles oldest submission first; {@code status} null means every status. */
    @Transactional(readOnly = true)
    public Page<DriverProfile> list(DriverStatus status, int page, int size) {
        PageRequest request = PageRequest.of(page, size, Sort.by("submittedAt", "id"));
        Page<Driver> result = status == null ? drivers.findAll(request) : drivers.findAllByStatus(status, request);
        return result.map(profiles::profileOf);
    }

    @Transactional(readOnly = true)
    public DriverProfile get(UUID driverId) {
        return profiles.profileOf(drivers.findById(driverId).orElseThrow(DriverProfileService::notFound));
    }

    /**
     * Approves the profile and its vehicle, which becomes the driver's vehicle ("gán xe", task 45). Only the
     * version the administrator reviewed can be approved: a resubmission in between answers 409.
     */
    @Transactional
    public DriverProfile approve(UUID driverId, long expectedVersion, UUID adminId) {
        return review(driverId, expectedVersion, DriverStatus.APPROVED, null, adminId);
    }

    @Transactional
    public DriverProfile reject(UUID driverId, long expectedVersion, UUID adminId, String reason) {
        return review(driverId, expectedVersion, DriverStatus.REJECTED, reason.trim(), adminId);
    }

    private DriverProfile review(UUID driverId, long expectedVersion, DriverStatus to, String reason,
            UUID adminId) {
        if (!drivers.existsById(driverId)) {
            throw DriverProfileService.notFound();
        }
        Instant now = clock.instant();
        if (drivers.changeStatus(driverId, DriverStatus.PENDING, expectedVersion, to, reason, now, adminId) == 0) {
            Driver current = drivers.findById(driverId).orElseThrow(DriverProfileService::notFound);
            if (current.getStatus() == DriverStatus.PENDING) {
                throw new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.DRIVER_PROFILE_CHANGED,
                        "The driver changed the profile after it was opened; review it again.");
            }
            throw new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.DRIVER_NOT_PENDING,
                    "The profile is not waiting for review.");
        }
        vehicles.changeStatus(driverId, to, now);
        return get(driverId);
    }
}
