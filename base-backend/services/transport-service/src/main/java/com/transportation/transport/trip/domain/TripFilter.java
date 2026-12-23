package com.transportation.transport.trip.domain;

import com.transportation.transport.fleet.domain.VehicleCategory;
import com.transportation.transport.trip.api.TripSearchItem;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Set;
import java.util.UUID;

/**
 * Optional search filters (task 19): null or empty means "any". The departure window [from, to) is local time at
 * the origin stop. A price range matches when at least one seat class costs that much, both ends included.
 */
public record TripFilter(Set<UUID> providerIds, VehicleCategory category, LocalTime departureFrom,
        LocalTime departureTo, Long priceMin, Long priceMax) {

    public boolean matches(TripSearchItem trip, ZoneId zone) {
        LocalTime departure = LocalTime.ofInstant(trip.departureTime(), zone);
        return (providerIds.isEmpty() || providerIds.contains(trip.providerId()))
                && (category == null || category == trip.vehicleCategory())
                && (departureFrom == null || !departure.isBefore(departureFrom))
                && (departureTo == null || departure.isBefore(departureTo))
                && matchesPrice(trip);
    }

    private boolean matchesPrice(TripSearchItem trip) {
        return (priceMin == null && priceMax == null) || trip.seatClasses().stream().anyMatch(c ->
                (priceMin == null || c.price() >= priceMin) && (priceMax == null || c.price() <= priceMax));
    }
}
