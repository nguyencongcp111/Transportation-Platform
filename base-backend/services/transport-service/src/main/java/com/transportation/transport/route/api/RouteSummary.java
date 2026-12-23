package com.transportation.transport.route.api;

import com.transportation.transport.route.domain.RouteStatus;
import java.util.UUID;

/** Addresses read "address, ward, province" without the parts a stop lacks; null when it has none. */
public record RouteSummary(UUID routeId, String name, RouteStatus status, int stopCount, String firstStopName,
        String lastStopName, String firstStopAddress, String lastStopAddress) {
}
