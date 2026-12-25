package com.transportation.transport.trip.api;

import com.transportation.transport.common.validation.SupportedDate;
import com.transportation.transport.fleet.domain.VehicleCategory;
import com.transportation.transport.trip.domain.TripFilter;
import com.transportation.transport.trip.domain.TripSearchService;
import com.transportation.transport.trip.domain.TripSort;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Set;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Public, no sign-in needed (UCBus01). */
@RestController
public class TripSearchController {

    private final TripSearchService service;

    public TripSearchController(TripSearchService service) {
        this.service = service;
    }

    /** {@code date} and the departure window are Vietnam time (transport.search.zone). */
    @GetMapping("/api/trips/search")
    TripSearchResponse search(@RequestParam UUID originStopId, @RequestParam UUID destinationStopId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) @SupportedDate LocalDate date,
            @RequestParam(defaultValue = "1") @Min(1) @Max(5) int passengers,
            @RequestParam(defaultValue = "") @Size(max = 50) Set<UUID> providerId,
            @RequestParam(required = false) VehicleCategory category,
            @RequestParam(required = false) @DateTimeFormat(pattern = "HH:mm") LocalTime departureFrom,
            @RequestParam(required = false) @DateTimeFormat(pattern = "HH:mm") LocalTime departureTo,
            @RequestParam(required = false) @Min(0) Long priceMin,
            @RequestParam(required = false) @Min(0) Long priceMax,
            @RequestParam(defaultValue = "DEPARTURE_ASC") TripSort sort,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return service.search(originStopId, destinationStopId, date, passengers,
                new TripFilter(providerId, category, departureFrom, departureTo, priceMin, priceMax), sort, page, size);
    }

    @GetMapping("/api/trips/{tripId}")
    TripDetailResponse detail(@PathVariable UUID tripId, @RequestParam UUID originStopId,
            @RequestParam UUID destinationStopId) {
        return service.detail(tripId, originStopId, destinationStopId);
    }
}
