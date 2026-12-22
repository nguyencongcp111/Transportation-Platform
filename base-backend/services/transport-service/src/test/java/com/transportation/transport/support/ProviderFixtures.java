package com.transportation.transport.support;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

/** A provider with one MANAGER, inserted with SQL; {@code bearer} is that manager's provider token. */
public final class ProviderFixtures {

    public record Fixture(UUID providerId, UUID userId, String bearer) {
    }

    private ProviderFixtures() {
    }

    public static Fixture approvedProvider(JdbcTemplate jdbc) {
        return withStatus(jdbc, "APPROVED");
    }

    public static Fixture withStatus(JdbcTemplate jdbc, String providerStatus) {
        UUID providerId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbc.update("insert into provider (id, name, status, phone, email, created_at, updated_at)"
                + " values (?, ?, ?, '0900000000', 'p@demo.local', now(), now())", providerId,
                "Nhà xe " + providerId.toString().substring(0, 6), providerStatus);
        jdbc.update("insert into provider_staff (provider_id, user_id, position) values (?, ?, 'MANAGER')",
                providerId, userId);
        return new Fixture(providerId, userId, TestTokens.bearer(userId, "provider"));
    }
}
