package com.transportation.transport.trip.management.api;

import com.transportation.transport.common.api.PageResponse;
import com.transportation.transport.common.validation.SupportedDate;
import com.transportation.transport.provideraccess.ProviderAccess;
import com.transportation.transport.trip.domain.TripStatus;
import com.transportation.transport.trip.management.domain.TripManagementService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Task 18. Not under GET /api/trips: that path is public and ignores tokens (plan T1). */
@RestController
@RequestMapping("/api/providers/me/trips")
@PreAuthorize("hasRole('PROVIDER')")
public class TripManagementController {

    private final TripManagementService trips;
    private final ProviderAccess access;

    public TripManagementController(TripManagementService trips, ProviderAccess access) {
        this.trips = trips;
        this.access = access;
    }

    @GetMapping
    PageResponse<ManagedTripSummary> list(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) @SupportedDate
            LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) @SupportedDate
            LocalDate to,
            @RequestParam(required = false) UUID routeId, @RequestParam(required = false) UUID vehicleId,
            @RequestParam(required = false) UUID scheduleId, @RequestParam(required = false) TripStatus status,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return trips.list(provider(jwt), from, to, routeId, vehicleId, scheduleId, status, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ManagedTripResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TripRequest request) {
        return trips.create(provider(jwt), request);
    }

    @GetMapping("/{tripId}")
    ManagedTripResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tripId) {
        return trips.get(provider(jwt), tripId);
    }

    @PutMapping("/{tripId}")
    ManagedTripResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tripId,
            @Valid @RequestBody TripRequest request) {
        return trips.update(provider(jwt), tripId, request);
    }

    @DeleteMapping("/{tripId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID tripId) {
        trips.delete(provider(jwt), tripId);
    }

    private UUID provider(Jwt jwt) {
        return access.require(jwt).providerId();
    }
}
