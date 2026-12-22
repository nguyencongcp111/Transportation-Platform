package com.transportation.transport.trip.management.api;

import com.transportation.transport.provideraccess.ProviderAccess;
import com.transportation.transport.trip.management.domain.TripScheduleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("hasRole('PROVIDER')")
public class TripScheduleController {

    private final TripScheduleService schedules;
    private final ProviderAccess access;

    public TripScheduleController(TripScheduleService schedules, ProviderAccess access) {
        this.schedules = schedules;
        this.access = access;
    }

    @PostMapping("/api/providers/me/trip-schedules")
    @ResponseStatus(HttpStatus.CREATED)
    TripScheduleResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TripScheduleRequest request) {
        return schedules.create(access.require(jwt).providerId(), request);
    }
}
