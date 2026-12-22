package com.transportation.transport.route;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.common.error.ValidationError;
import com.transportation.transport.route.domain.RouteStopInput;
import com.transportation.transport.route.domain.RouteStopRules;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Plan C4. */
class RouteStopRulesTest {

    static final UUID A = UUID.randomUUID();
    static final UUID B = UUID.randomUUID();
    static final UUID C = UUID.randomUUID();

    static List<String> fields(List<RouteStopInput> stops) {
        return RouteStopRules.validate(stops).stream().map(ValidationError::field).toList();
    }

    @Test
    void validListHasNoErrors() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, true, false), new RouteStopInput(B, 60, true, true),
                new RouteStopInput(C, 150, false, true)))).isEmpty();
    }

    @Test
    void singleStopIsRejected() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, true, true)))).containsExactly("stops");
    }

    @Test
    void duplicateStopIsRejected() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, true, false), new RouteStopInput(A, 60, false, true))))
                .containsExactly("stops[1].stopId");
    }

    @Test
    void firstOffsetMustBeZero() {
        assertThat(fields(List.of(new RouteStopInput(A, 10, true, false), new RouteStopInput(B, 60, false, true))))
                .containsExactly("stops[0].offsetMin");
    }

    @Test
    void offsetsMustStrictlyIncrease() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, true, false), new RouteStopInput(B, 60, true, true),
                new RouteStopInput(C, 60, false, true)))).containsExactly("stops[2].offsetMin");
    }

    @Test
    void firstStopMustBePickupAndLastDropoff() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, false, true), new RouteStopInput(B, 60, true, true),
                new RouteStopInput(C, 150, true, false)))).containsExactly("stops[0].pickup", "stops[2].dropoff");
    }

    @Test
    void middleStopMustPickUpOrDropOff() {
        assertThat(fields(List.of(new RouteStopInput(A, 0, true, false), new RouteStopInput(B, 60, false, false),
                new RouteStopInput(C, 150, false, true)))).containsExactly("stops[1]");
    }
}
