package com.transportation.transport.trip.api;

import com.transportation.transport.provideraccess.ProviderAccess;
import com.transportation.transport.trip.domain.TripOpeningService;
import com.transportation.transport.trip.domain.TripSaleService;
import com.transportation.transport.trip.management.api.ManagedTripResponse;
import com.transportation.transport.trip.management.domain.TripManagementService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** A provider opens, closes and reopens the sale of its trips (design §8.1, §11.1). */
@RestController
@PreAuthorize("hasRole('PROVIDER')")
public class TripSaleController {

    private final TripOpeningService opening;
    private final TripSaleService sales;
    private final TripManagementService trips;
    private final ProviderAccess access;

    public TripSaleController(TripOpeningService opening, TripSaleService sales, TripManagementService trips,
            ProviderAccess access) {
        this.opening = opening;
        this.sales = sales;
        this.trips = trips;
        this.access = access;
    }

    @PostMapping("/api/trips/{tripId}/opening")
    ManagedTripResponse open(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tripId) {
        UUID providerId = access.require(jwt).providerId();
        opening.openFor(providerId, tripId);
        return trips.get(providerId, tripId);
    }

    @PostMapping("/api/trips/{tripId}/sale-state")
    ManagedTripResponse changeSaleState(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tripId,
            @Valid @RequestBody SaleStateRequest request) {
        UUID providerId = access.require(jwt).providerId();
        sales.changeSaleState(providerId, tripId, request.status());
        return trips.get(providerId, tripId);
    }
}
