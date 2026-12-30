package com.transportation.booking.order.domain;

/** How customers look through their bookings; at any moment each booking is in exactly one group. */
public enum BookingGroup {

    /** Still to pay or to travel. A trip counts until the customer's own drop-off, not until the bus leaves. */
    UPCOMING,
    /** Travelled. */
    PAST,
    /** Cancelled, expired or past the time to pay. */
    ENDED
}
