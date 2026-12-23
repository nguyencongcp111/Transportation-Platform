package com.transportation.transport.trip.domain;

import com.transportation.transport.trip.api.TripSearchItem;
import java.util.Comparator;

/** Orders of the search results. Ties fall back to departure, then trip id, so pages never repeat or skip a trip. */
public enum TripSort {
    DEPARTURE_ASC(Comparator.comparing(TripSearchItem::departureTime)),
    DEPARTURE_DESC(Comparator.comparing(TripSearchItem::departureTime).reversed()),
    PRICE_ASC(Comparator.comparingLong(TripSearchItem::priceFrom)),
    PRICE_DESC(Comparator.comparingLong(TripSearchItem::priceFrom).reversed()),
    DURATION_ASC(Comparator.comparingInt(TripSearchItem::durationMinutes));

    private final Comparator<TripSearchItem> comparator;

    TripSort(Comparator<TripSearchItem> key) {
        this.comparator = key.thenComparing(TripSearchItem::departureTime).thenComparing(TripSearchItem::tripId);
    }

    public Comparator<TripSearchItem> comparator() {
        return comparator;
    }
}
