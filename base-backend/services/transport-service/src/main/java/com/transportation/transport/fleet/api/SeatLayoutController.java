package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.SeatLayoutService;
import com.transportation.transport.fleet.domain.SeatLayoutTemplate;
import com.transportation.transport.provideraccess.ProviderAccess;
import jakarta.validation.Valid;
import java.util.Arrays;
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
@RequestMapping("/api/providers/me")
@PreAuthorize("hasRole('PROVIDER')")
public class SeatLayoutController {

    private final SeatLayoutService layouts;
    private final ProviderAccess access;

    public SeatLayoutController(SeatLayoutService layouts, ProviderAccess access) {
        this.layouts = layouts;
        this.access = access;
    }

    @GetMapping("/seat-layout-templates")
    List<SeatLayoutTemplateResponse> templates(@AuthenticationPrincipal Jwt jwt) {
        access.require(jwt);
        return Arrays.stream(SeatLayoutTemplate.values()).map(SeatLayoutTemplateResponse::from).toList();
    }

    @GetMapping("/seat-layouts")
    List<SeatLayoutSummary> list(@AuthenticationPrincipal Jwt jwt) {
        return layouts.list(access.require(jwt).providerId());
    }

    @PostMapping("/seat-layouts")
    @ResponseStatus(HttpStatus.CREATED)
    SeatLayoutResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateSeatLayoutRequest request) {
        return layouts.create(access.require(jwt).providerId(), request);
    }

    @PostMapping("/seat-layouts/custom")
    @ResponseStatus(HttpStatus.CREATED)
    SeatLayoutResponse createCustom(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCustomSeatLayoutRequest request) {
        return layouts.createCustom(access.require(jwt).providerId(), request);
    }

    @GetMapping("/seat-layouts/{layoutId}")
    SeatLayoutResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID layoutId) {
        return layouts.get(access.require(jwt).providerId(), layoutId);
    }

    @PutMapping("/seat-layouts/{layoutId}/seat-classes")
    SeatLayoutResponse assign(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID layoutId,
            @Valid @RequestBody SeatAssignmentsRequest request) {
        return layouts.assign(access.require(jwt).providerId(), layoutId, request);
    }

    @PutMapping("/seat-layouts/{layoutId}/seat-name")
    SeatLayoutResponse rename(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID layoutId,
            @Valid @RequestBody SeatRenameRequest request) {
        return layouts.rename(access.require(jwt).providerId(), layoutId, request);
    }
}
