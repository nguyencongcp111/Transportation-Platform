package com.transportation.transport.provider.infra;

import com.transportation.transport.provider.api.ProviderOverviewResponse;
import com.transportation.transport.provider.api.ProviderOverviewResponse.Trips;
import com.transportation.transport.provider.api.ProviderOverviewResponse.Usage;
import com.transportation.transport.provider.domain.ProviderStatus;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Counts of one provider's trips, routes and vehicles. */
@Repository
public class ProviderOverviewQueries {

    private final NamedParameterJdbcTemplate jdbc;

    public ProviderOverviewQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public ProviderOverviewResponse overview(UUID providerId, Instant now) {
        return jdbc.queryForObject("""
                select p.id, p.name, p.status, t.on_sale, t.sale_closed, t.draft,
                       r.active as routes_active, r.total as routes_total,
                       v.active as vehicles_active, v.total as vehicles_total
                from provider p
                cross join (select count(*) filter (where status = 'ON_SALE') as on_sale,
                                   count(*) filter (where status = 'SALE_CLOSED') as sale_closed,
                                   count(*) filter (where status = 'DRAFT') as draft
                            from trip where provider_id = :p and departure_time > :now) t
                cross join (select count(*) filter (where status = 'ACTIVE') as active, count(*) as total
                            from route where provider_id = :p) r
                cross join (select count(*) filter (where status = 'ACTIVE') as active, count(*) as total
                            from vehicle where provider_id = :p) v
                where p.id = :p""",
                new MapSqlParameterSource("p", providerId).addValue("now", Timestamp.from(now)),
                (rs, i) -> new ProviderOverviewResponse(rs.getObject("id", UUID.class), rs.getString("name"),
                        ProviderStatus.valueOf(rs.getString("status")),
                        new Trips(rs.getInt("on_sale"), rs.getInt("sale_closed"), rs.getInt("draft")),
                        new Usage(rs.getInt("routes_active"), rs.getInt("routes_total")),
                        new Usage(rs.getInt("vehicles_active"), rs.getInt("vehicles_total"))));
    }
}
