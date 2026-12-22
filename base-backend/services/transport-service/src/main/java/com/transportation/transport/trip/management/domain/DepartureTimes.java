package com.transportation.transport.trip.management.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Local travel dates and times of the operator's zone ↔ stored instants (plan T2). */
@Component
public class DepartureTimes {

    private final ZoneId zone;

    public DepartureTimes(@Value("${transport.search.zone:Asia/Ho_Chi_Minh}") ZoneId zone) {
        this.zone = zone;
    }

    public Instant toInstant(LocalDate date, LocalTime time) {
        return date.atTime(time).atZone(zone).toInstant();
    }

    public LocalDate localDate(Instant instant) {
        return LocalDate.ofInstant(instant, zone);
    }

    public LocalTime localTime(Instant instant) {
        return LocalTime.ofInstant(instant, zone);
    }
}
