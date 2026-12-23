package com.transportation.transport.trip.infra;

import com.transportation.transport.inventory.infra.InitInventoryPayload;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Catalog queries needed to open a trip for sale. */
@Repository
public class TripOpeningQueries {

    public record TripForOpening(String status, Instant departureTime, UUID providerId, String providerStatus,
            UUID vehicleId, UUID routeId, boolean openingStarted, String cancellationRules) {
    }

    public record LayoutSeat(UUID seatId, String seatCode, int deck, int rowNo, int colNo, UUID seatClassId,
            String seatClassName) {
    }

    private final JdbcTemplate jdbc;

    public TripOpeningQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void lock(UUID tripId) {
        jdbc.queryForList("select id from trip where id = ? for update", UUID.class, tripId);
    }

    public void keepFares(UUID tripId, List<UUID> seatClassIds) {
        jdbc.update("delete from trip_fare where trip_id = ? and seat_class_id <> all (?)", tripId,
                seatClassIds.toArray(UUID[]::new));
    }

    /** Keeps the first marker: a retry does not look like a new opening. */
    public void markOpening(UUID tripId, Instant now) {
        jdbc.update("update trip set opening_started_at = coalesce(opening_started_at, ?) where id = ?",
                java.sql.Timestamp.from(now), tripId);
    }

    public Optional<TripForOpening> trip(UUID tripId) {
        return jdbc.query("""
                select t.status, t.departure_time, t.provider_id, p.status as provider_status, t.vehicle_id,
                       t.route_id, t.opening_started_at, cp.rules::text as rules
                from trip t
                join provider p on p.id = t.provider_id
                left join cancellation_policy cp on cp.provider_id = t.provider_id
                where t.id = ?""",
                (rs, i) -> new TripForOpening(rs.getString("status"), rs.getTimestamp("departure_time").toInstant(),
                        rs.getObject("provider_id", UUID.class), rs.getString("provider_status"),
                        rs.getObject("vehicle_id", UUID.class), rs.getObject("route_id", UUID.class),
                        rs.getTimestamp("opening_started_at") != null, rs.getString("rules")),
                tripId).stream().findFirst();
    }

    public List<LayoutSeat> seats(UUID vehicleId) {
        return jdbc.query("""
                select s.id, s.seat_code, s.deck, s.row_no, s.col_no, s.seat_class_id, sc.name as seat_class_name
                from seat s
                join vehicle v on v.layout_id = s.layout_id
                join seat_class sc on sc.id = s.seat_class_id
                where v.id = ?
                order by s.deck, s.row_no, s.col_no""",
                (rs, i) -> new LayoutSeat(rs.getObject("id", UUID.class), rs.getString("seat_code"),
                        rs.getInt("deck"), rs.getInt("row_no"), rs.getInt("col_no"),
                        rs.getObject("seat_class_id", UUID.class), rs.getString("seat_class_name")),
                vehicleId);
    }

    public Map<UUID, Long> fares(UUID tripId) {
        return jdbc.query("select seat_class_id, price from trip_fare where trip_id = ?",
                        (rs, i) -> Map.entry(rs.getObject("seat_class_id", UUID.class), rs.getLong("price")), tripId)
                .stream().collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    public List<InitInventoryPayload.RouteStop> routeStops(UUID routeId) {
        return jdbc.query("""
                select rs.stop_id, st.name, rs.stop_seq, rs.offset_min, rs.is_pickup, rs.is_dropoff
                from route_stop rs join stop st on st.id = rs.stop_id
                where rs.route_id = ?
                order by rs.stop_seq""",
                (rs, i) -> new InitInventoryPayload.RouteStop(rs.getObject("stop_id", UUID.class), rs.getString("name"),
                        rs.getInt("stop_seq"), rs.getInt("offset_min"), rs.getBoolean("is_pickup"),
                        rs.getBoolean("is_dropoff")),
                routeId);
    }
}
