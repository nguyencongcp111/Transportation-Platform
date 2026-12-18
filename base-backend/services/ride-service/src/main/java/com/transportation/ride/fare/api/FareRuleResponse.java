package com.transportation.ride.fare.api;

import com.transportation.ride.fare.domain.FareRule;
import java.time.Instant;
import java.util.UUID;

public record FareRuleResponse(int version, long baseFare, long pricePerKm, long pricePerMinute, long minimumFare,
        Instant effectiveFrom, UUID createdBy) {

    public static FareRuleResponse from(FareRule rule) {
        return new FareRuleResponse(rule.getVersion(), rule.getBaseFare(), rule.getPricePerKm(),
                rule.getPricePerMinute(), rule.getMinimumFare(), rule.getEffectiveFrom(), rule.getCreatedBy());
    }
}
