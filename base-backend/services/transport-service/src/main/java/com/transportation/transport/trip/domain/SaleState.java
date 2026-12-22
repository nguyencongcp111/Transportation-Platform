package com.transportation.transport.trip.domain;

/** What a provider asks for; also the wire value of booking-service's sale-state API (design §11.2). */
public enum SaleState {
    OPEN(TripStatus.ON_SALE), SALE_CLOSED(TripStatus.SALE_CLOSED);

    private final TripStatus tripStatus;

    SaleState(TripStatus tripStatus) {
        this.tripStatus = tripStatus;
    }

    TripStatus tripStatus() {
        return tripStatus;
    }
}
