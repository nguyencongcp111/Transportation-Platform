package com.transportation.transport.route.domain;

import java.util.UUID;

/** One stop of a route, in travel order; {@code stopSeq} is its position in the list. */
public record RouteStopInput(UUID stopId, int offsetMin, boolean pickup, boolean dropoff) {
}
