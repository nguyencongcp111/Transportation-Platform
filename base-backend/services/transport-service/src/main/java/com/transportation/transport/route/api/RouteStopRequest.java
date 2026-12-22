package com.transportation.transport.route.api;

import com.transportation.transport.route.domain.RouteStopInput;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

/** One stop, in travel order; {@code offsetMin} is minutes after departure from the first stop (plan C4). */
public record RouteStopRequest(@NotNull UUID stopId, @NotNull @Min(0) @Max(4320) Integer offsetMin, boolean pickup,
        boolean dropoff) {

    RouteStopInput toInput() {
        return new RouteStopInput(stopId, offsetMin, pickup, dropoff);
    }
}
