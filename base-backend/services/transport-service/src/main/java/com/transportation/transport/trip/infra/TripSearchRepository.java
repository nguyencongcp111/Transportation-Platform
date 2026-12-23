package com.transportation.transport.trip.infra;

import com.transportation.transport.fleet.domain.VehicleCategory;
import com.transportation.transport.trip.api.TripDetailResponse.SeatClassFare;
import com.transportation.transport.trip.api.TripSearchItem;
import com.transportation.transport.trip.api.TripSearchItem.StopRef;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read model for trip search and trip detail (SQL over the catalog tables). */
@Repository
public class TripSearchRepository {

    /** Trips between two stops, in travel order, with the departure at the origin inside [from, to). */
    private static final String CANDIDATES = """
            select t.id as trip_id, t.provider_id, p.name as provider_name, r.name as route_name,
                   o.stop_id as origin_id, os.name as origin_name, d.stop_id as destination_id, ds.name as destination_name,
                   t.departure_time + make_interval(mins => o.offset_min) as departure_at_origin,
                   t.departure_time + make_interval(mins => d.offset_min) as arrival_at_destination,
                   d.offset_min - o.offset_min as duration_minutes,
                   (select min(f.price) from trip_fare f where f.trip_id = t.id) as price_from,
                   vt.name as vehicle_type_name, vt.category as vehicle_category
            from trip t
            join provider p on p.id = t.provider_id
            join route r on r.id = t.route_id
            join vehicle v on v.id = t.vehicle_id
            join vehicle_type vt on vt.id = v.vehicle_type_id
            join route_stop o on o.route_id = t.route_id and o.stop_id = :origin and o.is_pickup
            join route_stop d on d.route_id = t.route_id and d.stop_id = :destination and d.is_dropoff
                              and d.stop_seq > o.stop_seq
            join stop os on os.id = o.stop_id
            join stop ds on ds.id = d.stop_id
            where t.status = 'ON_SALE'
              and t.departure_time + make_interval(mins => o.offset_min) >= :from
              and t.departure_time + make_interval(mins => o.offset_min) < :to
              and t.departure_time + make_interval(mins => o.offset_min) > :now
            """;

    public record TripHeader(UUID tripId, String status, String providerName, String vehicleTypeName,
            String routeName, UUID routeId, Instant departureTime) {
    }

    public record RouteStopRow(UUID stopId, String name, int stopSeq, int offsetMin, boolean pickup, boolean dropoff) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    public TripSearchRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<TripSearchItem> candidates(UUID origin, UUID destination, Instant from, Instant to, Instant now) {
        var params = new MapSqlParameterSource().addValue("origin", origin).addValue("destination", destination)
                .addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to))
                .addValue("now", Timestamp.from(now));
        List<TripSearchItem> trips = jdbc.query(CANDIDATES, params, TripSearchRepository::item);
        Map<UUID, List<SeatClassFare>> fares = fares(trips.stream().map(TripSearchItem::tripId).toList());
        return trips.stream().map(t -> t.withSeatClasses(fares.getOrDefault(t.tripId(), List.of()))).toList();
    }

    public Optional<TripHeader> header(UUID tripId) {
        return jdbc.query("""
                select t.id, t.status, p.name as provider_name, vt.name as vehicle_type_name, r.name as route_name,
                       t.route_id, t.departure_time
                from trip t
                join provider p on p.id = t.provider_id
                join route r on r.id = t.route_id
                join vehicle v on v.id = t.vehicle_id
                join vehicle_type vt on vt.id = v.vehicle_type_id
                where t.id = :id""", new MapSqlParameterSource("id", tripId),
                (rs, i) -> new TripHeader(rs.getObject("id", UUID.class), rs.getString("status"),
                        rs.getString("provider_name"), rs.getString("vehicle_type_name"), rs.getString("route_name"),
                        rs.getObject("route_id", UUID.class), rs.getTimestamp("departure_time").toInstant()))
                .stream().findFirst();
    }

    public List<RouteStopRow> routeStops(UUID routeId) {
        return jdbc.query("""
                select rs.stop_id, s.name, rs.stop_seq, rs.offset_min, rs.is_pickup, rs.is_dropoff
                from route_stop rs join stop s on s.id = rs.stop_id
                where rs.route_id = :route order by rs.stop_seq""", new MapSqlParameterSource("route", routeId),
                (rs, i) -> new RouteStopRow(rs.getObject("stop_id", UUID.class), rs.getString("name"),
                        rs.getInt("stop_seq"), rs.getInt("offset_min"), rs.getBoolean("is_pickup"),
                        rs.getBoolean("is_dropoff")));
    }

    public List<SeatClassFare> fares(UUID tripId) {
        return fares(List.of(tripId)).getOrDefault(tripId, List.of());
    }

    /** Fares per trip, cheapest first, read with one query for the whole search. */
    private Map<UUID, List<SeatClassFare>> fares(List<UUID> tripIds) {
        Map<UUID, List<SeatClassFare>> result = new HashMap<>();
        jdbc.query("""
                select f.trip_id, sc.id, sc.name, sc.amenities, f.price
                from trip_fare f join seat_class sc on sc.id = f.seat_class_id
                where f.trip_id = any(:ids) order by f.price, sc.name""",
                new MapSqlParameterSource("ids", tripIds.toArray(UUID[]::new)),
                (RowCallbackHandler) rs -> result.computeIfAbsent(rs.getObject("trip_id", UUID.class),
                        id -> new ArrayList<>()).add(new SeatClassFare(rs.getObject("id", UUID.class),
                        rs.getString("name"), rs.getString("amenities"), rs.getLong("price"))));
        return result;
    }

    private static TripSearchItem item(ResultSet rs, int row) throws SQLException {
        return new TripSearchItem(rs.getObject("trip_id", UUID.class), rs.getObject("provider_id", UUID.class),
                rs.getString("provider_name"), rs.getString("route_name"),
                new StopRef(rs.getObject("origin_id", UUID.class), rs.getString("origin_name")),
                new StopRef(rs.getObject("destination_id", UUID.class), rs.getString("destination_name")),
                rs.getTimestamp("departure_at_origin").toInstant(), rs.getTimestamp("arrival_at_destination").toInstant(),
                rs.getInt("duration_minutes"), rs.getLong("price_from"), rs.getString("vehicle_type_name"),
                VehicleCategory.valueOf(rs.getString("vehicle_category")), List.of(), null, false);
    }
}
