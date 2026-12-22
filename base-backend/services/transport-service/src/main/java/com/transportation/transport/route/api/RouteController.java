package com.transportation.transport.route.api;

import com.transportation.transport.provideraccess.ProviderAccess;
import com.transportation.transport.route.domain.RouteService;
import com.transportation.transport.route.domain.RouteStatus;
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

/** Task 16. The provider always comes from the token's ProviderStaff membership, never from the client. */
@RestController
@RequestMapping("/api/routes")
@PreAuthorize("hasRole('PROVIDER')")
public class RouteController {

    private final RouteService routes;
    private final ProviderAccess access;

    public RouteController(RouteService routes, ProviderAccess access) {
        this.routes = routes;
        this.access = access;
    }

    @GetMapping
    List<RouteSummary> list(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) RouteStatus status) {
        return routes.list(provider(jwt), status);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    RouteResponse create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RouteRequest request) {
        return routes.create(provider(jwt), request.name(), request.stopInputs());
    }

    @GetMapping("/{routeId}")
    RouteResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID routeId) {
        return routes.get(provider(jwt), routeId);
    }

    @PutMapping("/{routeId}")
    RouteResponse update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID routeId,
            @Valid @RequestBody RouteRequest request) {
        return routes.update(provider(jwt), routeId, request.name(), request.stopInputs());
    }

    @PutMapping("/{routeId}/status")
    RouteResponse changeStatus(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID routeId,
            @Valid @RequestBody RouteStatusRequest request) {
        return routes.changeStatus(provider(jwt), routeId, request.status());
    }

    private UUID provider(Jwt jwt) {
        return access.require(jwt).providerId();
    }
}
