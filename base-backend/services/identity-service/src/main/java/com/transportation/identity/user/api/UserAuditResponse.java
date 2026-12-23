package com.transportation.identity.user.api;

import com.transportation.identity.user.domain.UserAuditEntry;
import com.transportation.identity.user.infra.UserAuditRepository;
import java.time.Instant;
import java.util.UUID;

/** {@code role} only comes with GRANT_ROLE and REVOKE_ROLE, {@code reason} only with LOCK. */
public record UserAuditResponse(UUID id, String action, String role, String reason, UUID actorId, String actorEmail,
        Instant occurredAt) {

    static UserAuditResponse from(UserAuditRepository.Row row) {
        UserAuditEntry entry = row.getEntry();
        return new UserAuditResponse(entry.getId(), entry.getAction().name(),
                entry.getRole() == null ? null : entry.getRole().claimValue(), entry.getReason(), entry.getActorId(),
                row.getActorEmail(), entry.getOccurredAt());
    }
}
