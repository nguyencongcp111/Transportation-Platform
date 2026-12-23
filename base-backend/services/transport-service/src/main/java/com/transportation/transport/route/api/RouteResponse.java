package com.transportation.transport.route.api;

import com.transportation.transport.route.domain.RouteStatus;
import java.util.List;
import java.util.UUID;

/** {@code inUse}: a trip of this route is in sale, so its stop list is locked (plan C5). */
public record RouteResponse(UUID routeId, String name, RouteStatus status, boolean inUse, List<Stop> stops) {

    public record Stop(UUID stopId, String name, String ward, String province, int stopSeq, int offsetMin,
            boolean pickup, boolean dropoff) {
    }
}
