package com.transportation.transport.route.api;

import com.transportation.transport.route.domain.RouteStatus;
import java.util.UUID;

public record RouteSummary(UUID routeId, String name, RouteStatus status, int stopCount, String firstStopName,
        String lastStopName) {
}
