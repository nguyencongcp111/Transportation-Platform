package com.transportation.ride.driver.domain;

/** Operational state of a driver (D5). ON_RIDE is set by dispatch, which the taxi base does not have yet. */
public enum DriverAvailability {
    OFFLINE, AVAILABLE, ON_RIDE
}
