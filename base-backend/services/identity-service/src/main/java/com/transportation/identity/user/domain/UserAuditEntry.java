package com.transportation.identity.user.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One change an administrator made to an account. Never updated or deleted. */
@Entity
@Table(name = "user_audit_log")
public class UserAuditEntry {

    @Id
    private UUID id;

    @Column(name = "actor_id", nullable = false)
    private UUID actorId;

    @Column(name = "target_user_id", nullable = false)
    private UUID targetUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserAuditAction action;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Role role;

    @Column(length = 500)
    private String reason;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected UserAuditEntry() {
    }

    /** {@code role} is null for a lock or unlock; {@code reason} only comes with a lock. */
    public static UserAuditEntry of(UUID actorId, UUID targetUserId, UserAuditAction action, Role role, String reason,
            Instant now) {
        UserAuditEntry entry = new UserAuditEntry();
        entry.id = UUID.randomUUID();
        entry.actorId = actorId;
        entry.targetUserId = targetUserId;
        entry.action = action;
        entry.role = role;
        entry.reason = reason;
        entry.occurredAt = now;
        return entry;
    }

    public UUID getId() {
        return id;
    }

    public UUID getActorId() {
        return actorId;
    }

    public UserAuditAction getAction() {
        return action;
    }

    public Role getRole() {
        return role;
    }

    public String getReason() {
        return reason;
    }

    public Instant getOccurredAt() {
        return occurredAt;
    }
}
