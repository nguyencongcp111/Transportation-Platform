package com.transportation.transport.fleet.api;

import com.transportation.transport.fleet.domain.VehicleTypeService;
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
@RequestMapping("/api/providers/me/vehicle-types")
@PreAuthorize("hasRole('PROVIDER')")
public class VehicleTypeController {

    private final VehicleTypeService types;
    private final ProviderAccess access;

    public VehicleTypeController(VehicleTypeService types, ProviderAccess access) {
        this.types = types;
        this.access = access;
    }

    @GetMapping
    List<VehicleTypeResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return types.list(access.require(jwt).providerId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    VehicleTypeResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody VehicleTypeRequest request) {
        return types.create(access.require(jwt).providerId(), request);
    }

    @PutMapping("/{vehicleTypeId}")
    VehicleTypeResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID vehicleTypeId,
            @Valid @RequestBody VehicleTypeRequest request) {
        return types.update(access.require(jwt).providerId(), vehicleTypeId, request);
    }
}
