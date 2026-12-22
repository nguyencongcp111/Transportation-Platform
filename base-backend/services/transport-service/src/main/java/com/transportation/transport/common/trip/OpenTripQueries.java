package com.transportation.transport.common.trip;

import java.sql.Timestamp;
import java.time.Clock;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Whether a route, vehicle or seat layout is used by a trip that is in sale (plan C5). Its sale configuration was
 * sent to booking-service when it opened, so it must not change (design §7.1, ADR-002 §4.3). Other DRAFT trips do not count.
 */
@Repository
public class OpenTripQueries {

    /**
     * Also a DRAFT whose opening has started: booking-service may already hold its configuration (plan T8). It counts
     * only until departure, since it can neither be opened nor booked afterwards.
     */
    private static final String IN_SALE = "(t.status in ('ON_SALE', 'SALE_CLOSED', 'DEPARTED', 'CANCELLING')"
            + " or (t.status = 'DRAFT' and t.opening_started_at is not null and t.departure_time > ?))";

    private final JdbcTemplate jdbc;
    private final Clock clock;

    public OpenTripQueries(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public boolean routeHasOpenTrips(UUID routeId) {
        return exists("select 1 from trip t where t.route_id = ? and " + IN_SALE, routeId);
    }

    public boolean vehicleHasOpenTrips(UUID vehicleId) {
        return exists("select 1 from trip t where t.vehicle_id = ? and " + IN_SALE, vehicleId);
    }

    public boolean layoutHasOpenTrips(UUID layoutId) {
        return exists("select 1 from trip t join vehicle v on v.id = t.vehicle_id where v.layout_id = ? and "
                + IN_SALE, layoutId);
    }

    private boolean exists(String sql, UUID id) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select exists (" + sql + ")", Boolean.class, id,
                Timestamp.from(clock.instant())));
    }
}
