package com.transportation.transport.route.domain;

import com.transportation.transport.common.error.ValidationError;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Plan C4: what makes the ordered stop list of a route valid. Size and offset bounds are bean-validated. */
public final class RouteStopRules {

    private RouteStopRules() {
    }

    public static List<ValidationError> validate(List<RouteStopInput> stops) {
        List<ValidationError> errors = new ArrayList<>();
        if (stops.size() < 2) {
            errors.add(new ValidationError("stops", "A route needs at least two stops."));
            return errors;
        }
        Set<UUID> seen = new HashSet<>();
        int last = stops.size() - 1;
        for (int i = 0; i < stops.size(); i++) {
            RouteStopInput stop = stops.get(i);
            if (!seen.add(stop.stopId())) {
                errors.add(new ValidationError("stops[%d].stopId".formatted(i), "A stop appears twice."));
            }
            if (i == 0 && stop.offsetMin() != 0) {
                errors.add(new ValidationError("stops[0].offsetMin", "The first stop is at minute 0."));
            }
            if (i > 0 && stop.offsetMin() <= stops.get(i - 1).offsetMin()) {
                errors.add(new ValidationError("stops[%d].offsetMin".formatted(i),
                        "Minutes must increase along the route."));
            }
            if (i == 0 && !stop.pickup()) {
                errors.add(new ValidationError("stops[0].pickup", "The first stop must be a pick-up point."));
            }
            if (i == last && !stop.dropoff()) {
                errors.add(new ValidationError("stops[%d].dropoff".formatted(i), "The last stop must be a drop-off point."));
            }
            if (i > 0 && i < last && !stop.pickup() && !stop.dropoff()) {
                errors.add(new ValidationError("stops[%d]".formatted(i), "A stop must be a pick-up or drop-off point."));
            }
        }
        return errors;
    }
}
