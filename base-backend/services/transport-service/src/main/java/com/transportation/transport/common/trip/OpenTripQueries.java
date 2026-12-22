package com.transportation.transport.common.trip;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Whether a route, vehicle or seat layout is used by a trip that is in sale (plan C5). Its sale configuration was
 * sent to booking-service when it opened, so it must not change (design §7.1, ADR-002 §4.3). DRAFT trips do not count.
 */
@Repository
public class OpenTripQueries {

    static final String IN_SALE_STATUSES = "('ON_SALE', 'SALE_CLOSED', 'DEPARTED', 'CANCELLING')";

    private final JdbcTemplate jdbc;

    public OpenTripQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean routeHasOpenTrips(UUID routeId) {
        return exists("select 1 from trip where route_id = ? and status in " + IN_SALE_STATUSES, routeId);
    }

    public boolean vehicleHasOpenTrips(UUID vehicleId) {
        return exists("select 1 from trip where vehicle_id = ? and status in " + IN_SALE_STATUSES, vehicleId);
    }

    public boolean layoutHasOpenTrips(UUID layoutId) {
        return exists("select 1 from trip t join vehicle v on v.id = t.vehicle_id where v.layout_id = ? and t.status in "
                + IN_SALE_STATUSES, layoutId);
    }

    private boolean exists(String sql, UUID id) {
        return Boolean.TRUE.equals(jdbc.queryForObject("select exists (" + sql + ")", Boolean.class, id));
    }
}
