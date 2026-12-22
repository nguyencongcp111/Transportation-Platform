package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatClassService;
import com.transportation.transport.provideraccess.ProviderAccess;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/providers/me/seat-classes")
@PreAuthorize("hasRole('PROVIDER')")
public class SeatClassController {

    private final SeatClassService seatClasses;
    private final ProviderAccess access;

    public SeatClassController(SeatClassService seatClasses, ProviderAccess access) {
        this.seatClasses = seatClasses;
        this.access = access;
    }

    @GetMapping
    List<SeatClassResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return seatClasses.list(access.require(jwt).providerId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    SeatClassResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SeatClassRequest request) {
        return seatClasses.create(access.require(jwt).providerId(), request);
    }

    @PutMapping("/{seatClassId}")
    SeatClassResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID seatClassId,
            @Valid @RequestBody SeatClassRequest request) {
        return seatClasses.update(access.require(jwt).providerId(), seatClassId, request);
    }
}
