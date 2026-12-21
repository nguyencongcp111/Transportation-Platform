package com.transportation.ride.driver.domain;

import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.driver.DriverErrorCodes;
import com.transportation.ride.driver.infra.DriverRepository;
import java.time.Clock;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** An approved driver going online or offline (ADR-003 §7, D5). */
@Service
public class AvailabilityService {

    private final DriverRepository drivers;
    private final DriverProfileService profiles;
    private final Clock clock;

    public AvailabilityService(DriverRepository drivers, DriverProfileService profiles, Clock clock) {
        this.drivers = drivers;
        this.profiles = profiles;
        this.clock = clock;
    }

    /** Setting the current value again changes nothing. */
    @Transactional
    public DriverProfile set(UUID userId, boolean available) {
        Driver driver = drivers.findByUserId(userId).orElseThrow(DriverProfileService::notFound);
        if (driver.getStatus() != DriverStatus.APPROVED) {
            throw new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.DRIVER_NOT_APPROVED,
                    "The driver profile is not approved.");
        }
        DriverAvailability target = available ? DriverAvailability.AVAILABLE : DriverAvailability.OFFLINE;
        if (driver.getAvailability() != target) {
            driver.changeAvailability(target, clock.instant());
            drivers.saveAndFlush(driver);
        }
        return profiles.profileOf(driver);
    }
}
