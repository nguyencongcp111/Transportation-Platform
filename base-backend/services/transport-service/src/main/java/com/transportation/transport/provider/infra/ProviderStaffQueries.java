package com.transportation.transport.provider.infra;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Provider membership (ProviderStaff), checked by transport-service for every provider's data (design §12.4). */
@Repository
public class ProviderStaffQueries {

    private final JdbcTemplate jdbc;

    public ProviderStaffQueries(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean isStaffOfAnyProvider(UUID userId) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "select exists (select 1 from provider_staff where user_id = ?)", Boolean.class, userId));
    }
}
