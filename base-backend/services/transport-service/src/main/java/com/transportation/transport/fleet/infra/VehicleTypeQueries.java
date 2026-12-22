package com.transportation.transport.fleet.infra;

import com.transportation.transport.fleet.api.VehicleTypeResponse;
import com.transportation.transport.fleet.domain.VehicleCategory;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class VehicleTypeQueries {

    private final NamedParameterJdbcTemplate jdbc;

    public VehicleTypeQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<VehicleTypeResponse> list(UUID providerId) {
        return jdbc.query("select id, name, category from vehicle_type where provider_id = :p order by name, id",
                new MapSqlParameterSource("p", providerId), VehicleTypeQueries::map);
    }

    public Optional<VehicleTypeResponse> find(UUID providerId, UUID id) {
        return jdbc.query("select id, name, category from vehicle_type where provider_id = :p and id = :id",
                new MapSqlParameterSource("p", providerId).addValue("id", id), VehicleTypeQueries::map)
                .stream().findFirst();
    }

    public void insert(UUID providerId, UUID id, String name, VehicleCategory category, Instant now) {
        jdbc.update("""
                insert into vehicle_type (id, provider_id, name, category, created_at, updated_at)
                values (:id, :p, :name, :category, :now, :now)""", params(providerId, id, name, category, now));
    }

    public int update(UUID providerId, UUID id, String name, VehicleCategory category, Instant now) {
        return jdbc.update("""
                update vehicle_type set name = :name, category = :category, updated_at = :now
                where id = :id and provider_id = :p""", params(providerId, id, name, category, now));
    }

    private static MapSqlParameterSource params(UUID providerId, UUID id, String name, VehicleCategory category,
            Instant now) {
        return new MapSqlParameterSource("p", providerId).addValue("id", id).addValue("name", name)
                .addValue("category", category.name()).addValue("now", Timestamp.from(now));
    }

    private static VehicleTypeResponse map(ResultSet rs, int i) throws SQLException {
        return new VehicleTypeResponse(rs.getObject("id", UUID.class), rs.getString("name"),
                VehicleCategory.valueOf(rs.getString("category")));
    }
}
