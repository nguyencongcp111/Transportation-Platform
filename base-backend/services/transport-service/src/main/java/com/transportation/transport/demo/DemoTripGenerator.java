package com.transportation.transport.demo;

import com.transportation.transport.common.error.ApiException;
import com.transportation.transport.inventory.infra.BookingUnavailableException;
import com.transportation.transport.trip.domain.TripOpeningService;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * LOCAL DEVELOPMENT ONLY (transport.demo.enabled, set in application-local.yml): keeps the demo
 * catalog (db/seed) supplied with trips for the next days and opens them for sale through the real
 * TripOpeningService, i.e. the same internal booking-service API as production. Idempotent.
 */
@Component
@EnableScheduling
@ConditionalOnProperty(name = "transport.demo.enabled", havingValue = "true")
public class DemoTripGenerator {

    private static final Logger log = LoggerFactory.getLogger(DemoTripGenerator.class);

    private static final UUID PROVIDER_BAC_NAM = id("d001");
    private static final UUID PROVIDER_HA_THANH = id("d002");

    /** A demo departure: route, vehicle, local departure time (Vietnam) and fare per seat class. */
    record Departure(UUID routeId, UUID vehicleId, LocalTime time, Map<UUID, Long> fares) {
    }

    private static final Map<UUID, Long> SLEEPER = Map.of(id("e001"), 250_000L, id("e002"), 180_000L);
    private static final Map<UUID, Long> LIMO = Map.of(id("e003"), 320_000L, id("e004"), 220_000L);

    /** 10 departures a day across the three demo routes. */
    static final List<Departure> SCHEDULE = List.of(
            new Departure(id("c001"), id("8001"), LocalTime.of(6, 0), SLEEPER),
            new Departure(id("c001"), id("8002"), LocalTime.of(9, 30), SLEEPER),
            new Departure(id("c001"), id("8001"), LocalTime.of(14, 0), SLEEPER),
            new Departure(id("c001"), id("8002"), LocalTime.of(21, 0), SLEEPER),
            new Departure(id("c003"), id("8002"), LocalTime.of(5, 30), SLEEPER),
            new Departure(id("c003"), id("8001"), LocalTime.of(17, 0), SLEEPER),
            new Departure(id("c002"), id("8003"), LocalTime.of(7, 0), LIMO),
            new Departure(id("c002"), id("8004"), LocalTime.of(10, 0), LIMO),
            new Departure(id("c002"), id("8003"), LocalTime.of(15, 0), LIMO),
            new Departure(id("c002"), id("8004"), LocalTime.of(19, 0), LIMO));

    private final JdbcTemplate jdbc;
    private final TripOpeningService opening;
    private final Clock clock;
    private final ZoneId zone;
    private final int daysAhead;

    public DemoTripGenerator(JdbcTemplate jdbc, TripOpeningService opening, Clock clock,
            @Value("${transport.search.zone:Asia/Ho_Chi_Minh}") ZoneId zone,
            @Value("${transport.demo.days-ahead:14}") int daysAhead) {
        this.jdbc = jdbc;
        this.opening = opening;
        this.clock = clock;
        this.zone = zone;
        this.daysAhead = daysAhead;
    }

    @Scheduled(initialDelayString = "${transport.demo.initial-delay:5s}", fixedDelayString = "${transport.demo.interval:10m}")
    public void runOnce() {
        Instant now = clock.instant();
        int created = createTrips(now);
        int opened = openDraftTrips(now);
        if (created > 0 || opened > 0) {
            log.info("Demo data: created {} trips, opened {} trips for sale", created, opened);
        }
    }

    private int createTrips(Instant now) {
        int created = 0;
        LocalDate today = LocalDate.ofInstant(now, zone);
        for (int day = 0; day < daysAhead; day++) {
            for (Departure departure : SCHEDULE) {
                Instant at = today.plusDays(day).atTime(departure.time()).atZone(zone).toInstant();
                if (!at.isAfter(now)) {
                    continue;
                }
                List<UUID> inserted = jdbc.queryForList("""
                        insert into trip (id, provider_id, route_id, vehicle_id, departure_time, status, created_at, updated_at)
                        select ?, r.provider_id, r.id, ?, ?, 'DRAFT', now(), now() from route r where r.id = ?
                        on conflict (vehicle_id, departure_time) do nothing
                        returning id""", UUID.class, UUID.randomUUID(), departure.vehicleId(), Timestamp.from(at),
                        departure.routeId());
                for (UUID tripId : inserted) {
                    departure.fares().forEach((seatClassId, price) -> jdbc.update(
                            "insert into trip_fare (trip_id, seat_class_id, price) values (?, ?, ?)",
                            tripId, seatClassId, price));
                    created++;
                }
            }
        }
        return created;
    }

    private int openDraftTrips(Instant now) {
        List<UUID> drafts = jdbc.queryForList("""
                select id from trip where status = 'DRAFT' and departure_time > ? and provider_id in (?, ?)
                order by departure_time""", UUID.class, Timestamp.from(now), PROVIDER_BAC_NAM, PROVIDER_HA_THANH);
        int opened = 0;
        for (UUID tripId : drafts) {
            try {
                opening.open(tripId);
                opened++;
            } catch (BookingUnavailableException e) {
                log.warn("Demo data: booking-service unavailable, {} trips stay DRAFT until the next run",
                        drafts.size() - opened);
                break;
            } catch (ApiException e) {
                log.warn("Demo data: trip {} not opened: {}", tripId, e.getMessage());
            }
        }
        return opened;
    }

    private static UUID id(String suffix) {
        return UUID.fromString("00000000-0000-0000-0000-" + "0".repeat(12 - suffix.length()) + suffix);
    }
}
