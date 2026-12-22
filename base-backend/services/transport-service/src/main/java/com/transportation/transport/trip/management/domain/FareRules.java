package com.transportation.transport.trip.management.domain;

import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.trip.management.api.FareRequest;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Plan T6: every seat class of the vehicle's layout has exactly one fare, and no other class has one. */
public final class FareRules {

    private FareRules() {
    }

    public static List<ValidationError> validate(Set<UUID> layoutClassIds, List<FareRequest> fares) {
        Set<UUID> priced = fares.stream().map(FareRequest::seatClassId).collect(Collectors.toSet());
        if (priced.size() == fares.size() && priced.equals(layoutClassIds)) {
            return List.of();
        }
        return List.of(new ValidationError("fares", "Exactly one fare is needed for each seat class of the vehicle."));
    }
}
