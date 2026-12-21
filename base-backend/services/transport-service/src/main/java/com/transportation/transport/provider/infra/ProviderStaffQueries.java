package com.transportation.transport.provider.infra;

import java.sql.Timestamp;
import java.time.Instant;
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

    /** The applicant becomes the provider's manager when the application is approved (design §12.4 step 1). */
    public void addManager(UUID providerId, UUID userId) {
        jdbc.update("insert into provider_staff (provider_id, user_id, position) values (?, ?, 'MANAGER')"
                + " on conflict do nothing", providerId, userId);
    }

    /**
     * Every approved provider gets a cancellation policy so its trips can be opened for sale (design §14). The
     * provider configures its own rules in Sprint 3 (task 31).
     */
    public void ensureDefaultCancellationPolicy(UUID providerId, Instant now) {
        jdbc.update("insert into cancellation_policy (id, provider_id, rules, created_at, updated_at)"
                + " values (?, ?, ?::jsonb, ?, ?) on conflict (provider_id) do nothing", UUID.randomUUID(), providerId,
                DEFAULT_CANCELLATION_RULES, Timestamp.from(now), Timestamp.from(now));
    }

    static final String DEFAULT_CANCELLATION_RULES =
            "[{\"hoursBeforeDeparture\":24,\"refundPercent\":90},{\"hoursBeforeDeparture\":4,\"refundPercent\":50}]";
}
