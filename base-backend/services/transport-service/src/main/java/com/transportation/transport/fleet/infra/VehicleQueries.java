package com.transportation.transport.fleet.infra;

import com.transportation.transport.fleet.domain.VehicleStatus;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class VehicleQueries {

    public record VehicleRow(UUID id, String plate, VehicleStatus status, UUID vehicleTypeId, UUID layoutId) {
    }

    private final NamedParameterJdbcTemplate jdbc;

    public VehicleQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<VehicleRow> list(UUID providerId, VehicleStatus status) {
        return jdbc.query("""
                select id, plate, status, vehicle_type_id, layout_id from vehicle
                where provider_id = :p and (cast(:status as text) is null or status = cast(:status as text))
                order by plate_normalized""", new MapSqlParameterSource("p", providerId)
                .addValue("status", status == null ? null : status.name()), VehicleQueries::map);
    }

    public Optional<VehicleRow> find(UUID providerId, UUID id) {
        return jdbc.query("""
                select id, plate, status, vehicle_type_id, layout_id from vehicle
                where provider_id = :p and id = :id""", new MapSqlParameterSource("p", providerId).addValue("id", id),
                VehicleQueries::map).stream().findFirst();
    }

    /** Locks the vehicle row while its layout is checked against trips on sale. */
    public Optional<VehicleRow> lock(UUID providerId, UUID id) {
        return jdbc.query("""
                select id, plate, status, vehicle_type_id, layout_id from vehicle
                where provider_id = :p and id = :id for update""",
                new MapSqlParameterSource("p", providerId).addValue("id", id), VehicleQueries::map).stream().findFirst();
    }

    public void insert(UUID providerId, UUID id, String plate, String plateNormalized, UUID typeId, UUID layoutId,
            Instant now) {
        jdbc.update("""
                insert into vehicle (id, provider_id, vehicle_type_id, layout_id, plate, plate_normalized, status,
                                     created_at, updated_at)
                values (:id, :p, :type, :layout, :plate, :norm, 'ACTIVE', :now, :now)""",
                new MapSqlParameterSource("id", id).addValue("p", providerId).addValue("type", typeId)
                        .addValue("layout", layoutId).addValue("plate", plate).addValue("norm", plateNormalized)
                        .addValue("now", Timestamp.from(now)));
    }

    public void update(UUID id, String plate, String plateNormalized, UUID typeId, UUID layoutId, Instant now) {
        jdbc.update("""
                update vehicle set plate = :plate, plate_normalized = :norm, vehicle_type_id = :type,
                       layout_id = :layout, updated_at = :now where id = :id""",
                new MapSqlParameterSource("id", id).addValue("type", typeId).addValue("layout", layoutId)
                        .addValue("plate", plate).addValue("norm", plateNormalized).addValue("now", Timestamp.from(now)));
    }

    public void changeStatus(UUID id, VehicleStatus status, Instant now) {
        jdbc.update("update vehicle set status = :status, updated_at = :now where id = :id",
                new MapSqlParameterSource("id", id).addValue("status", status.name())
                        .addValue("now", Timestamp.from(now)));
    }

    private static VehicleRow map(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new VehicleRow(rs.getObject("id", UUID.class), rs.getString("plate"),
                VehicleStatus.valueOf(rs.getString("status")), rs.getObject("vehicle_type_id", UUID.class),
                rs.getObject("layout_id", UUID.class));
    }
}
