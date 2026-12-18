package com.transportation.ride.fare.api;

import com.transportation.ride.fare.domain.FareService;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Standard taxi vehicle types: readable by any signed-in user; fares changed by administrators. */
@RestController
@RequestMapping("/api/taxi/vehicle-types")
public class VehicleTypeController {

    private final FareService fares;

    public VehicleTypeController(FareService fares) {
        this.fares = fares;
    }

    @GetMapping
    List<VehicleTypeResponse> list() {
        return fares.activeTypes().stream().map(VehicleTypeResponse::from).toList();
    }

    @GetMapping("/{code}/fare-rules")
    @PreAuthorize("hasRole('ADMIN')")
    List<FareRuleResponse> history(@PathVariable String code) {
        return fares.history(code).stream().map(FareRuleResponse::from).toList();
    }

    @PostMapping("/{code}/fare-rules")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    FareRuleResponse addVersion(@PathVariable String code, @Valid @RequestBody NewFareRuleRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return FareRuleResponse.from(fares.addVersion(code, request, UUID.fromString(jwt.getSubject())));
    }
}
