package com.transportation.booking.hold;

public final class HoldErrorCodes {

    public static final String TRIP_NOT_ON_SALE = "TRIP_NOT_ON_SALE";
    public static final String SEAT_UNAVAILABLE = "SEAT_UNAVAILABLE";
    public static final String TOO_MANY_PASSENGERS = "TOO_MANY_PASSENGERS";

    /** The hold is no longer live: past its deadline, released or already used. */
    public static final String HOLD_EXPIRED = "HOLD_EXPIRED";
    public static final String HOLD_NOT_FOUND = "HOLD_NOT_FOUND";

    private HoldErrorCodes() {
    }
}
