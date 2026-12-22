package com.transportation.transport.fleet.infra;

import com.transportation.transport.fleet.api.SeatClassResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** seat_class rows of one provider; amenities are stored joined by ", " (plan C9). */
@Repository
public class SeatClassQueries {

    static final String SEPARATOR = ", ";

    private final NamedParameterJdbcTemplate jdbc;

    public SeatClassQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<SeatClassResponse> list(UUID providerId) {
        return jdbc.query("select id, name, amenities from seat_class where provider_id = :p order by name, id",
                new MapSqlParameterSource("p", providerId), SeatClassQueries::map);
    }

    public Optional<SeatClassResponse> find(UUID providerId, UUID id) {
        return jdbc.query("select id, name, amenities from seat_class where provider_id = :p and id = :id",
                new MapSqlParameterSource("p", providerId).addValue("id", id), SeatClassQueries::map).stream().findFirst();
    }

    /** The ids among {@code ids} that belong to the provider. */
    public Set<UUID> owned(UUID providerId, Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return Set.of();
        }
        return Set.copyOf(jdbc.queryForList("select id from seat_class where provider_id = :p and id in (:ids)",
                new MapSqlParameterSource("p", providerId).addValue("ids", ids), UUID.class));
    }

    public void insert(UUID providerId, UUID id, String name, List<String> amenities, Instant now) {
        jdbc.update("""
                insert into seat_class (id, provider_id, name, amenities, created_at, updated_at)
                values (:id, :p, :name, :amenities, :now, :now)""", params(providerId, id, name, amenities, now));
    }

    public int update(UUID providerId, UUID id, String name, List<String> amenities, Instant now) {
        return jdbc.update("""
                update seat_class set name = :name, amenities = :amenities, updated_at = :now
                where id = :id and provider_id = :p""", params(providerId, id, name, amenities, now));
    }

    private static MapSqlParameterSource params(UUID providerId, UUID id, String name, List<String> amenities,
            Instant now) {
        String joined = amenities.isEmpty() ? null : String.join(SEPARATOR, amenities);
        return new MapSqlParameterSource("p", providerId).addValue("id", id).addValue("name", name)
                .addValue("amenities", joined).addValue("now", Timestamp.from(now));
    }

    private static SeatClassResponse map(ResultSet rs, int i) throws SQLException {
        String amenities = rs.getString("amenities");
        List<String> list = amenities == null || amenities.isBlank() ? List.of()
                : Arrays.stream(amenities.split(",")).map(String::trim).filter(s -> !s.isEmpty())
                        .collect(Collectors.toList());
        return new SeatClassResponse(rs.getObject("id", UUID.class), rs.getString("name"), list);
    }
}
