package com.transportation.transport.trip.management;

import static org.assertj.core.api.Assertions.assertThat;

import com.transportation.transport.trip.management.domain.ScheduleDates;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Plan T5. 2026-12-21 is a Monday. */
class ScheduleDatesTest {

    static final LocalDate MONDAY = LocalDate.of(2026, 12, 21);

    @Test
    void bothEndsAreIncludedAcrossTheYearEnd() {
        assertThat(ScheduleDates.between(MONDAY, LocalDate.of(2027, 1, 3), Set.of(1, 5))).containsExactly(MONDAY,
                LocalDate.of(2026, 12, 25), LocalDate.of(2026, 12, 28), LocalDate.of(2027, 1, 1));
    }

    @Test
    void singleDayRange() {
        assertThat(ScheduleDates.between(MONDAY, MONDAY, Set.of(1))).containsExactly(MONDAY);
        assertThat(ScheduleDates.between(MONDAY, MONDAY, Set.of(2, 7))).isEmpty();
    }
}
