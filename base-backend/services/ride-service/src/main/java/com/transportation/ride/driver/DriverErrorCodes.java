package com.transportation.ride.driver;

/** Error codes of driver onboarding and availability. */
public final class DriverErrorCodes {

    public static final String DRIVER_PROFILE_NOT_FOUND = "DRIVER_PROFILE_NOT_FOUND";
    public static final String PLATE_ALREADY_REGISTERED = "PLATE_ALREADY_REGISTERED";
    public static final String DRIVER_PROFILE_LOCKED = "DRIVER_PROFILE_LOCKED";
    public static final String DRIVER_NOT_PENDING = "DRIVER_NOT_PENDING";
    public static final String DRIVER_NOT_APPROVED = "DRIVER_NOT_APPROVED";
    public static final String DRIVER_PROFILE_CHANGED = "DRIVER_PROFILE_CHANGED";

    private DriverErrorCodes() {
    }
}
