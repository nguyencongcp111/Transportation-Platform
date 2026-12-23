package com.transportation.transport.route.infra;

import com.transportation.transport.route.api.RouteResponse;
import com.transportation.transport.route.api.RouteSummary;
import com.transportation.transport.route.domain.RouteStatus;
import com.transportation.transport.route.domain.RouteStopInput;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** The ordered stop list of a route (route_stop) and the provider's route list. */
@Repository
public class RouteStopQueries {

    private final JdbcTemplate jdbc;

    public RouteStopQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<RouteStopInput> inputs(UUID routeId) {
        return jdbc.query("select stop_id, offset_min, is_pickup, is_dropoff from route_stop where route_id = ?"
                        + " order by stop_seq",
                (rs, i) -> new RouteStopInput(rs.getObject("stop_id", UUID.class), rs.getInt("offset_min"),
                        rs.getBoolean("is_pickup"), rs.getBoolean("is_dropoff")), routeId);
    }

    public List<RouteResponse.Stop> stops(UUID routeId) {
        return jdbc.query("""
                select rs.stop_id, s.name, s.ward, s.province, rs.stop_seq, rs.offset_min, rs.is_pickup,
                       rs.is_dropoff
                from route_stop rs join stop s on s.id = rs.stop_id
                where rs.route_id = ? order by rs.stop_seq""",
                (rs, i) -> new RouteResponse.Stop(rs.getObject("stop_id", UUID.class), rs.getString("name"),
                        rs.getString("ward"), rs.getString("province"), rs.getInt("stop_seq"),
                        rs.getInt("offset_min"), rs.getBoolean("is_pickup"), rs.getBoolean("is_dropoff")), routeId);
    }

    /** Deletes the old list and inserts the new one, stop_seq = 1..n; the caller holds the route lock. */
    public void replace(UUID routeId, List<RouteStopInput> stops) {
        jdbc.update("delete from route_stop where route_id = ?", routeId);
        for (int i = 0; i < stops.size(); i++) {
            RouteStopInput stop = stops.get(i);
            jdbc.update("insert into route_stop (route_id, stop_seq, stop_id, offset_min, is_pickup, is_dropoff)"
                    + " values (?, ?, ?, ?, ?, ?)", routeId, i + 1, stop.stopId(), stop.offsetMin(), stop.pickup(),
                    stop.dropoff());
        }
    }

    public List<RouteSummary> summaries(UUID providerId, RouteStatus status) {
        return jdbc.query("""
                select r.id, r.name, r.status, count(rs.stop_seq) as stop_count,
                       (select s.name from route_stop f join stop s on s.id = f.stop_id
                        where f.route_id = r.id order by f.stop_seq limit 1) as first_stop,
                       (select s.name from route_stop l join stop s on s.id = l.stop_id
                        where l.route_id = r.id order by l.stop_seq desc limit 1) as last_stop,
                       (select nullif(concat_ws(', ', s.address, s.ward, s.province), '')
                        from route_stop f join stop s on s.id = f.stop_id
                        where f.route_id = r.id order by f.stop_seq limit 1) as first_address,
                       (select nullif(concat_ws(', ', s.address, s.ward, s.province), '')
                        from route_stop l join stop s on s.id = l.stop_id
                        where l.route_id = r.id order by l.stop_seq desc limit 1) as last_address
                from route r left join route_stop rs on rs.route_id = r.id
                where r.provider_id = ? and (?::text is null or r.status = ?::text)
                group by r.id, r.name, r.status
                order by r.name, r.id""",
                (rs, i) -> new RouteSummary(rs.getObject("id", UUID.class), rs.getString("name"),
                        RouteStatus.valueOf(rs.getString("status")), rs.getInt("stop_count"),
                        rs.getString("first_stop"), rs.getString("last_stop"),
                        rs.getString("first_address"), rs.getString("last_address")),
                providerId, status == null ? null : status.name(), status == null ? null : status.name());
    }
}
