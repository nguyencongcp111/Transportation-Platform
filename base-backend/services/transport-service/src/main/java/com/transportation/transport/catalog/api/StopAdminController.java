package com.transportation.transport.catalog.api;

import com.transportation.transport.catalog.domain.StopService;
import com.transportation.transport.provideraccess.ProviderAccess;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** A provider adds a stop that is missing from the shared catalog. */
@RestController
@PreAuthorize("hasRole('PROVIDER')")
public class StopAdminController {

    private final StopService stops;
    private final ProviderAccess access;

    public StopAdminController(StopService stops, ProviderAccess access) {
        this.stops = stops;
        this.access = access;
    }

    @PostMapping("/api/stops")
    @ResponseStatus(HttpStatus.CREATED)
    StopSuggestion create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateStopRequest request) {
        access.require(jwt);
        return stops.create(request);
    }
}
