package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleService;
import com.transportation.transport.fleet.domain.VehicleStatus;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/vehicles")
@PreAuthorize("hasRole('PROVIDER')")
public class VehicleController {

    private final VehicleService vehicles;
    private final ProviderAccess access;

    public VehicleController(VehicleService vehicles, ProviderAccess access) {
        this.vehicles = vehicles;
        this.access = access;
    }

    @GetMapping
    List<VehicleResponse> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) VehicleStatus status) {
        return vehicles.list(provider(jwt), status);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    VehicleResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody VehicleRequest request) {
        return vehicles.create(provider(jwt), request);
    }

    @GetMapping("/{vehicleId}")
    VehicleResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID vehicleId) {
        return vehicles.get(provider(jwt), vehicleId);
    }

    @PutMapping("/{vehicleId}")
    VehicleResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID vehicleId,
            @Valid @RequestBody VehicleRequest request) {
        return vehicles.update(provider(jwt), vehicleId, request);
    }

    @PutMapping("/{vehicleId}/status")
    VehicleResponse changeStatus(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID vehicleId,
            @Valid @RequestBody VehicleStatusRequest request) {
        return vehicles.changeStatus(provider(jwt), vehicleId, request.status());
    }

    private UUID provider(Jwt jwt) {
        return access.require(jwt).providerId();
    }
}
