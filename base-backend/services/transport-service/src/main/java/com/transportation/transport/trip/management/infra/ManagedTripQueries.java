package com.transportation.transport.trip.management.infra;

import com.transportation.transport.trip.domain.TripStatus;
import com.transportation.transport.trip.management.api.FareRequest;
import com.transportation.transport.trip.management.api.ManagedTripResponse;
import com.transportation.transport.trip.management.api.ManagedTripSummary;
import com.transportation.transport.trip.management.api.TripScheduleRequest;
import com.transportation.transport.trip.management.domain.DepartureTimes;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Trips as their provider manages them. Reads and writes are scoped to one provider by the caller's id. */
@Repository
public class ManagedTripQueries {

    /** Minutes from the first to the last stop; arrival is always derived, never stored (plan T3). */
    private static final String DURATION =
            "(select coalesce(max(rs.offset_min), 0) from route_stop rs where rs.route_id = %s)";

    private static final String SELECT = """
            select t.id, t.schedule_id, t.status, t.opening_started_at, t.route_id, r.name as route_name, t.vehicle_id,
                   v.plate, t.departure_time, %s as duration_min,
                   (select min(f.price) from trip_fare f where f.trip_id = t.id) as price_from
            """.formatted(DURATION.formatted("t.route_id"));

    private static final String FROM = """
             from trip t join route r on r.id = t.route_id join vehicle v on v.id = t.vehicle_id
            where t.provider_id = :p
            """;

    public record RouteRow(UUID id, boolean active) {
    }

    public record TripLock(TripStatus status, boolean openingStarted, Instant departure) {
    }

    /** A trip that occupies a vehicle during [departure, arrival). */
    public record Busy(UUID tripId, Instant departure, Instant arrival) {
    }

    public record Filter(Instant from, Instant to, UUID routeId, UUID vehicleId, UUID scheduleId, TripStatus status) {
    }

    private final NamedParameterJdbcTemplate jdbc;
    private final DepartureTimes times;

    public ManagedTripQueries(NamedParameterJdbcTemplate jdbc, DepartureTimes times) {
        this.jdbc = jdbc;
        this.times = times;
    }

    /** Keeps the route's stop list stable until the transaction ends (stop edits take FOR UPDATE). */
    public Optional<RouteRow> shareRoute(UUID providerId, UUID routeId) {
        return jdbc.query("select id, status from route where provider_id = :p and id = :id for share",
                new MapSqlParameterSource("p", providerId).addValue("id", routeId),
                (rs, i) -> new RouteRow(rs.getObject("id", UUID.class), "ACTIVE".equals(rs.getString("status"))))
                .stream().findFirst();
    }

    public int durationMin(UUID routeId) {
        return jdbc.queryForObject("select " + DURATION.formatted(":id"), new MapSqlParameterSource("id", routeId),
                Integer.class);
    }

    public Set<UUID> seatClassIds(UUID layoutId) {
        return Set.copyOf(jdbc.queryForList("select distinct seat_class_id from seat where layout_id = :id",
                new MapSqlParameterSource("id", layoutId), UUID.class));
    }

    /** Trips of the vehicle overlapping [from, to), except {@code exclude}; cancelled ones do not count (plan T4). */
    public List<Busy> busy(UUID vehicleId, Instant from, Instant to, UUID exclude) {
        String arrival = "t.departure_time + make_interval(mins => " + DURATION.formatted("t.route_id") + "::int)";
        return jdbc.query("select t.id, t.departure_time, " + arrival + " as arrival from trip t"
                        + " where t.vehicle_id = :v and t.status not in ('CANCELLING', 'CANCELLED')"
                        + " and (cast(:exclude as uuid) is null or t.id <> cast(:exclude as uuid))"
                        + " and t.departure_time < :to and " + arrival + " > :from order by t.departure_time",
                new MapSqlParameterSource("v", vehicleId).addValue("exclude", exclude)
                        .addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to)),
                (rs, i) -> new Busy(rs.getObject("id", UUID.class), rs.getTimestamp("departure_time").toInstant(),
                        rs.getTimestamp("arrival").toInstant()));
    }

    public Optional<TripLock> lockTrip(UUID providerId, UUID tripId) {
        return jdbc.query("select status, opening_started_at, departure_time from trip"
                        + " where provider_id = :p and id = :id for update",
                new MapSqlParameterSource("p", providerId).addValue("id", tripId),
                (rs, i) -> new TripLock(TripStatus.valueOf(rs.getString("status")),
                        rs.getTimestamp("opening_started_at") != null, rs.getTimestamp("departure_time").toInstant()))
                .stream().findFirst();
    }

    public void insert(UUID tripId, UUID providerId, UUID scheduleId, UUID routeId, UUID vehicleId, Instant departure,
            Instant now) {
        jdbc.update("""
                insert into trip (id, provider_id, schedule_id, route_id, vehicle_id, departure_time, status,
                                  created_at, updated_at)
                values (:id, :p, :schedule, :route, :vehicle, :departure, 'DRAFT', :now, :now)""",
                new MapSqlParameterSource("id", tripId).addValue("p", providerId).addValue("schedule", scheduleId)
                        .addValue("route", routeId).addValue("vehicle", vehicleId)
                        .addValue("departure", Timestamp.from(departure)).addValue("now", Timestamp.from(now)));
    }

    public void insertSchedule(UUID scheduleId, UUID providerId, TripScheduleRequest request, Instant now) {
        String days = request.daysOfWeek().stream().sorted().map(String::valueOf).collect(Collectors.joining());
        jdbc.update("""
                insert into trip_schedule (id, provider_id, route_id, vehicle_id, departure_time, days_of_week,
                                           start_date, end_date, created_at)
                values (:id, :p, :route, :vehicle, :time, :days, :start, :end, :now)""",
                new MapSqlParameterSource("id", scheduleId).addValue("p", providerId)
                        .addValue("route", request.routeId()).addValue("vehicle", request.vehicleId())
                        .addValue("time", request.departureTime()).addValue("days", days)
                        .addValue("start", request.startDate()).addValue("end", request.endDate())
                        .addValue("now", Timestamp.from(now)));
    }

    public void update(UUID tripId, UUID routeId, UUID vehicleId, Instant departure, Instant now) {
        jdbc.update("""
                update trip set route_id = :route, vehicle_id = :vehicle, departure_time = :departure, updated_at = :now
                where id = :id""", new MapSqlParameterSource("id", tripId).addValue("route", routeId)
                .addValue("vehicle", vehicleId).addValue("departure", Timestamp.from(departure))
                .addValue("now", Timestamp.from(now)));
    }

    public void replaceFares(UUID tripId, List<FareRequest> fares) {
        jdbc.update("delete from trip_fare where trip_id = :id", new MapSqlParameterSource("id", tripId));
        jdbc.batchUpdate("insert into trip_fare (trip_id, seat_class_id, price) values (:id, :class, :price)",
                fares.stream().map(f -> new MapSqlParameterSource("id", tripId).addValue("class", f.seatClassId())
                        .addValue("price", f.price())).toArray(MapSqlParameterSource[]::new));
    }

    public void delete(UUID tripId) {
        MapSqlParameterSource id = new MapSqlParameterSource("id", tripId);
        jdbc.update("delete from trip_fare where trip_id = :id", id);
        jdbc.update("delete from trip where id = :id", id);
    }

    public Optional<ManagedTripResponse> find(UUID providerId, UUID tripId) {
        return jdbc.query(SELECT + FROM + " and t.id = :id",
                        new MapSqlParameterSource("p", providerId).addValue("id", tripId), this::summary)
                .stream().findFirst().map(t -> ManagedTripResponse.of(t, fares(tripId)));
    }

    private List<ManagedTripResponse.Fare> fares(UUID tripId) {
        return jdbc.query("""
                select f.seat_class_id, sc.name, f.price from trip_fare f join seat_class sc on sc.id = f.seat_class_id
                where f.trip_id = :id order by sc.name""", new MapSqlParameterSource("id", tripId),
                (rs, i) -> new ManagedTripResponse.Fare(rs.getObject("seat_class_id", UUID.class),
                        rs.getString("name"), rs.getLong("price")));
    }

    public long count(UUID providerId, Filter filter) {
        return jdbc.queryForObject("select count(*)" + FROM + where(filter), params(providerId, filter), Long.class);
    }

    public List<ManagedTripSummary> list(UUID providerId, Filter filter, int page, int size) {
        return jdbc.query(SELECT + FROM + where(filter) + " order by t.departure_time, t.id limit :size offset :offset",
                params(providerId, filter).addValue("size", size).addValue("offset", (long) page * size),
                this::summary);
    }

    private static String where(Filter f) {
        return " and t.departure_time >= :from and t.departure_time < :to"
                + (f.routeId() == null ? "" : " and t.route_id = :route")
                + (f.vehicleId() == null ? "" : " and t.vehicle_id = :vehicle")
                + (f.scheduleId() == null ? "" : " and t.schedule_id = :schedule")
                + (f.status() == null ? "" : " and t.status = :status");
    }

    private static MapSqlParameterSource params(UUID providerId, Filter f) {
        return new MapSqlParameterSource("p", providerId).addValue("from", Timestamp.from(f.from()))
                .addValue("to", Timestamp.from(f.to())).addValue("route", f.routeId())
                .addValue("vehicle", f.vehicleId()).addValue("schedule", f.scheduleId())
                .addValue("status", f.status() == null ? null : f.status().name());
    }

    private ManagedTripSummary summary(ResultSet rs, int i) throws SQLException {
        TripStatus status = TripStatus.valueOf(rs.getString("status"));
        boolean openingStarted = rs.getTimestamp("opening_started_at") != null;
        boolean draft = status == TripStatus.DRAFT;
        Instant departure = rs.getTimestamp("departure_time").toInstant();
        return new ManagedTripSummary(rs.getObject("id", UUID.class), rs.getObject("schedule_id", UUID.class), status,
                draft && !openingStarted, draft && openingStarted, rs.getObject("route_id", UUID.class),
                rs.getString("route_name"), rs.getObject("vehicle_id", UUID.class), rs.getString("plate"),
                times.localDate(departure), times.localTime(departure), departure,
                departure.plusSeconds(60L * rs.getInt("duration_min")), rs.getObject("price_from", Long.class));
    }
}
