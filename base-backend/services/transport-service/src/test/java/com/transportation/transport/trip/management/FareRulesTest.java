package com.transportation.transport.trip.management;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.trip.management.api.FareRequest;
import com.transportation.transport.trip.management.domain.FareRules;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Plan T6: exactly one fare per seat class of the vehicle's layout. */
class FareRulesTest {

    static final UUID A = UUID.randomUUID();
    static final UUID B = UUID.randomUUID();

    static List<String> fields(FareRequest... fares) {
        return FareRules.validate(Set.of(A, B), List.of(fares)).stream().map(ValidationError::field).toList();
    }

    static FareRequest fare(UUID id) {
        return new FareRequest(id, 100_000L);
    }

    @Test
    void oneFarePerClassIsValid() {
        assertThat(fields(fare(A), fare(B))).isEmpty();
    }

    @Test
    void missingUnknownOrRepeatedClassIsRejected() {
        assertThat(fields(fare(A))).containsExactly("fares");
        assertThat(fields(fare(A), fare(B), fare(UUID.randomUUID()))).containsExactly("fares");
        assertThat(fields(fare(A), fare(B), fare(B))).containsExactly("fares");
    }
}
