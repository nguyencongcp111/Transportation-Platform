package com.transportation.transport.trip.management.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/** The days a weekly schedule runs (plan T5). */
public final class ScheduleDates {

    private ScheduleDates() {
    }

    /** Both ends included; {@code isoDays} are 1 = Monday … 7 = Sunday. */
    public static List<LocalDate> between(LocalDate start, LocalDate end, Set<Integer> isoDays) {
        return start.datesUntil(end.plusDays(1)).filter(d -> isoDays.contains(d.getDayOfWeek().getValue())).toList();
    }
}
