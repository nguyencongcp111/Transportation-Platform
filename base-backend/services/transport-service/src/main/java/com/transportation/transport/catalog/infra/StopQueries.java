package com.transportation.transport.catalog.infra;

import com.transportation.transport.catalog.api.StopSuggestion;
import com.transportation.transport.common.text.TextNormalizer;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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

    /**
     * Drop-off stops reachable from {@code origin} on a route that has a trip on sale. The route's own status is not
     * checked: a deactivated route takes no new trips, but its trips already on sale keep selling (plan C6).
     */
    public List<StopSuggestion> destinationsFrom(UUID origin, String normalizedQuery) {
        return jdbc.query("""
                select distinct s.id, s.name, s.province,
                       (s.name_normalized like :prefix escape '\\') as starts_with
                from route_stop o
                join route r on r.id = o.route_id
                join route_stop d on d.route_id = o.route_id and d.is_dropoff and d.stop_seq > o.stop_seq
                join stop s on s.id = d.stop_id
                where o.stop_id = :origin and o.is_pickup
                  and exists (select 1 from trip t where t.route_id = r.id and t.status = 'ON_SALE')
                  and s.name_normalized like :contains escape '\\'
                order by starts_with desc, s.name
                limit :limit""", params(normalizedQuery).addValue("origin", origin), StopQueries::map);
    }

    public void insert(UUID id, String name, String normalizedName, String province, String address, Instant now) {
        jdbc.update("""
                insert into stop (id, name, name_normalized, province, address, created_at, updated_at)
                values (:id, :name, :normalized, :province, :address, :now, :now)""",
                new MapSqlParameterSource().addValue("id", id).addValue("name", name)
                        .addValue("normalized", normalizedName).addValue("province", province)
                        .addValue("address", address).addValue("now", Timestamp.from(now)));
    }

    /** Id of a stop with this normalized name whose province matches after {@link TextNormalizer#normalize}. */
    public Optional<UUID> findSame(String normalizedName, String province) {
        String wanted = TextNormalizer.normalize(province);
        return jdbc.query("select id, province from stop where name_normalized = :normalized",
                        new MapSqlParameterSource("normalized", normalizedName),
                        (rs, i) -> Map.entry(rs.getObject("id", UUID.class),
                                rs.getString("province") == null ? "" : rs.getString("province")))
                .stream().filter(e -> TextNormalizer.normalize(e.getValue()).equals(wanted))
                .map(Map.Entry::getKey).findFirst();
    }

    public UUID idByNormalizedNameAndProvince(String normalizedName, String province) {
        return jdbc.queryForObject(
                "select id from stop where name_normalized = :normalized and coalesce(province, '') = :province",
                new MapSqlParameterSource("normalized", normalizedName).addValue("province", province), UUID.class);
    }

    /** Names of the given stops, keyed by id; unknown ids are absent. */
    public Map<UUID, String> namesById(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<UUID, String> names = new HashMap<>();
        jdbc.query("select id, name from stop where id in (:ids)", new MapSqlParameterSource("ids", ids),
                rs -> {
                    names.put(rs.getObject("id", UUID.class), rs.getString("name"));
                });
        return names;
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
