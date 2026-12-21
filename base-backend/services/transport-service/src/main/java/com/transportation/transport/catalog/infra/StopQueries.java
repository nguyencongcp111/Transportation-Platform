package com.transportation.transport.catalog.infra;

import com.transportation.transport.catalog.api.StopSuggestion;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class StopQueries {

    private static final int LIMIT = 10;

    private final NamedParameterJdbcTemplate jdbc;

    public StopQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Stops whose normalized name contains {@code normalizedQuery}; names starting with it come first. */
    public List<StopSuggestion> byName(String normalizedQuery) {
        return jdbc.query("""
                select id, name, province from stop
                where name_normalized like :contains escape '\\'
                order by (name_normalized like :prefix escape '\\') desc, name
                limit :limit""", params(normalizedQuery), StopQueries::map);
    }

    /** Drop-off stops reachable from {@code origin} on an active route that has a trip on sale. */
    public List<StopSuggestion> destinationsFrom(UUID origin, String normalizedQuery) {
        return jdbc.query("""
                select distinct s.id, s.name, s.province,
                       (s.name_normalized like :prefix escape '\\') as starts_with
                from route_stop o
                join route r on r.id = o.route_id and r.status = 'ACTIVE'
                join route_stop d on d.route_id = o.route_id and d.is_dropoff and d.stop_seq > o.stop_seq
                join stop s on s.id = d.stop_id
                where o.stop_id = :origin and o.is_pickup
                  and exists (select 1 from trip t where t.route_id = r.id and t.status = 'ON_SALE')
                  and s.name_normalized like :contains escape '\\'
                order by starts_with desc, s.name
                limit :limit""", params(normalizedQuery).addValue("origin", origin), StopQueries::map);
    }

    private static MapSqlParameterSource params(String query) {
        String escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return new MapSqlParameterSource().addValue("contains", "%" + escaped + "%")
                .addValue("prefix", escaped + "%").addValue("limit", LIMIT);
    }

    private static StopSuggestion map(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new StopSuggestion(rs.getObject("id", UUID.class), rs.getString("name"), rs.getString("province"));
    }
}
