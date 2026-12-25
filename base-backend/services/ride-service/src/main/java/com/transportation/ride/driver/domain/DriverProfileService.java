package com.transportation.ride.driver.domain;

import com.transportation.ride.common.error.ApiException;
import com.transportation.ride.driver.DriverErrorCodes;
import com.transportation.ride.driver.api.SubmitDriverProfileRequest;
import com.transportation.ride.driver.infra.DriverRepository;
import com.transportation.ride.driver.infra.DriverVehicleRepository;
import com.transportation.ride.fare.FareErrorCodes;
import com.transportation.ride.fare.domain.TaxiVehicleType;
import com.transportation.ride.fare.infra.TaxiVehicleTypeRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A driver's own profile and vehicle: submission and resubmission (ADR-003 §5.2). */
@Service
public class DriverProfileService {

    /** The profile and whether this submission created it. */
    public record Submission(DriverProfile profile, boolean created) {
    }

    private final DriverRepository drivers;
    private final DriverVehicleRepository vehicles;
    private final TaxiVehicleTypeRepository types;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    public DriverProfileService(DriverRepository drivers, DriverVehicleRepository vehicles,
            TaxiVehicleTypeRepository types, JdbcTemplate jdbc, Clock clock) {
        this.drivers = drivers;
        this.vehicles = vehicles;
        this.types = types;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DriverProfile mine(UUID userId) {
        return profileOf(drivers.findByUserId(userId).orElseThrow(DriverProfileService::notFound));
    }

    @Transactional(readOnly = true)
    public DriverProfile profileOf(Driver driver) {
        DriverVehicle vehicle = vehicles.findByDriverId(driver.getId())
                .orElseThrow(() -> new IllegalStateException("Driver without vehicle: " + driver.getId()));
        TaxiVehicleType type = types.findById(vehicle.getVehicleTypeId())
                .orElseThrow(() -> new IllegalStateException("Unknown vehicle type: " + vehicle.getVehicleTypeId()));
        return new DriverProfile(driver, vehicle, type);
    }

    /** Creates the profile, or resubmits it while PENDING or REJECTED; an APPROVED profile is locked. */
    @Transactional
    public Submission submit(UUID userId, SubmitDriverProfileRequest request) {
        lockSubmissionsOf(userId);
        Instant now = clock.instant();
        TaxiVehicleType type = types.findByCodeAndActiveTrue(request.vehicle().vehicleTypeCode())
                .orElseThrow(() -> new ApiException(HttpStatus.UNPROCESSABLE_CONTENT,
                        FareErrorCodes.VEHICLE_TYPE_NOT_FOUND, "Unknown vehicle type."));
        String plate = PlateNumbers.normalize(request.vehicle().plateNumber());
        Driver driver = drivers.findByUserId(userId).orElse(null);
        boolean created = driver == null;
        if (created) {
            driver = Driver.submitNew(userId, request.fullName(), request.phone(), request.licenseNumber(), now);
        } else if (driver.getStatus() == DriverStatus.APPROVED) {
            throw new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.DRIVER_PROFILE_LOCKED,
                    "An approved profile cannot be changed.");
        } else {
            driver.resubmit(request.fullName(), request.phone(), request.licenseNumber(), now);
        }
        if (created ? vehicles.existsByPlateNormalized(plate)
                : vehicles.existsByPlateNormalizedAndDriverIdNot(plate, driver.getId())) {
            throw plateTaken();
        }
        Driver saved;
        try {
            saved = drivers.saveAndFlush(driver);
        } catch (ObjectOptimisticLockingFailureException reviewedMeanwhile) {
            // The only concurrent writer of a profile is an administrator's review: never overwrite it.
            throw new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.DRIVER_PROFILE_LOCKED,
                    "The profile was reviewed meanwhile; reload it.");
        }
        DriverVehicle vehicle = vehicles.findByDriverId(saved.getId())
                .orElseGet(() -> DriverVehicle.declare(saved.getId(), now));
        vehicle.update(request.vehicle().plateNumber(), request.vehicle().makeModel(), request.vehicle().color(),
                type.getId(), now);
        try {
            vehicles.saveAndFlush(vehicle);
        } catch (DataIntegrityViolationException concurrentSamePlate) {
            throw plateTaken();
        }
        return new Submission(new DriverProfile(saved, vehicle, type), created);
    }

    /** One submission per user at a time: a double click becomes a resubmission instead of a second insert. */
    private void lockSubmissionsOf(UUID userId) {
        jdbc.query("select pg_advisory_xact_lock(hashtextextended(?, 0))", (RowCallbackHandler) row -> { },
                "driver-profile:" + userId);
    }

    static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, DriverErrorCodes.DRIVER_PROFILE_NOT_FOUND,
                "Driver profile not found.");
    }

    private static ApiException plateTaken() {
        return new ApiException(HttpStatus.CONFLICT, DriverErrorCodes.PLATE_ALREADY_REGISTERED,
                "The licence plate is already registered.");
    }
}
