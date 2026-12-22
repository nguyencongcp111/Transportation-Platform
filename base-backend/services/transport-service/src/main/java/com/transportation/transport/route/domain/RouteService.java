package com.transportation.transport.route.domain;

import com.transportation.transport.catalog.infra.StopQueries;
import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.common.error.ErrorCodes;
import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.common.trip.OpenTripQueries;
import com.transportation.transport.route.RouteErrorCodes;
import com.transportation.transport.route.api.RouteResponse;
import com.transportation.transport.route.api.RouteSummary;
import com.transportation.transport.route.infra.RouteRepository;
import com.transportation.transport.route.infra.RouteStopQueries;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Task 16: a provider's routes and the order of their stops. Every lookup is scoped to the provider (plan C2). */
@Service
public class RouteService {

    private final RouteRepository routes;
    private final RouteStopQueries routeStops;
    private final StopQueries stops;
    private final OpenTripQueries openTrips;
    private final Clock clock;

    public RouteService(RouteRepository routes, RouteStopQueries routeStops, StopQueries stops,
            OpenTripQueries openTrips, Clock clock) {
        this.routes = routes;
        this.routeStops = routeStops;
        this.stops = stops;
        this.openTrips = openTrips;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RouteSummary> list(UUID providerId, RouteStatus status) {
        return routeStops.summaries(providerId, status);
    }

    @Transactional(readOnly = true)
    public RouteResponse get(UUID providerId, UUID routeId) {
        return response(routes.findByIdAndProviderId(routeId, providerId).orElseThrow(RouteService::notFound));
    }

    @Transactional
    public RouteResponse create(UUID providerId, String name, List<RouteStopInput> stopList) {
        validate(stopList);
        Route route = routes.saveAndFlush(Route.create(providerId, name, clock.instant()));
        routeStops.replace(route.getId(), stopList);
        return response(route);
    }

    /** Renaming is always allowed; changing the stop list is not while a trip of the route is in sale (C5). */
    @Transactional
    public RouteResponse update(UUID providerId, UUID routeId, String name, List<RouteStopInput> stopList) {
        validate(stopList);
        Route route = routes.lockByIdAndProviderId(routeId, providerId).orElseThrow(RouteService::notFound);
        Instant now = clock.instant();
        if (!routeStops.inputs(routeId).equals(stopList)) {
            if (openTrips.routeHasOpenTrips(routeId)) {
                throw new ApiException(HttpStatus.CONFLICT, RouteErrorCodes.ROUTE_IN_USE,
                        "A trip of this route is on sale; its stops cannot change.");
            }
            routeStops.replace(routeId, stopList);
        }
        route.rename(name, now);
        return response(route);
    }

    @Transactional
    public RouteResponse changeStatus(UUID providerId, UUID routeId, RouteStatus status) {
        Route route = routes.findByIdAndProviderId(routeId, providerId).orElseThrow(RouteService::notFound);
        route.changeStatus(status, clock.instant());
        return response(route);
    }

    private void validate(List<RouteStopInput> stopList) {
        List<ValidationError> errors = RouteStopRules.validate(stopList);
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, ErrorCodes.VALIDATION_ERROR,
                    "One or more fields are invalid.").withProperty("errors", errors);
        }
        Map<UUID, String> known = stops.namesById(stopList.stream().map(RouteStopInput::stopId).toList());
        for (int i = 0; i < stopList.size(); i++) {
            if (!known.containsKey(stopList.get(i).stopId())) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, RouteErrorCodes.STOP_NOT_FOUND,
                        "Unknown stop.").withProperty("errors",
                        List.of(new ValidationError("stops[%d].stopId".formatted(i), "Unknown stop.")));
            }
        }
    }

    private RouteResponse response(Route route) {
        return new RouteResponse(route.getId(), route.getName(), route.getStatus(),
                openTrips.routeHasOpenTrips(route.getId()), routeStops.stops(route.getId()));
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, RouteErrorCodes.ROUTE_NOT_FOUND, "Route not found.");
    }
}
