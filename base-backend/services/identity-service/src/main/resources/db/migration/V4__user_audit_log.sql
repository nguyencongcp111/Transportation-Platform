-- What administrators changed on accounts. Append-only: written in the same transaction as the change.
CREATE TABLE user_audit_log (
    id             uuid PRIMARY KEY,
    actor_id       uuid        NOT NULL REFERENCES users (id),
    target_user_id uuid        NOT NULL REFERENCES users (id),
    action         varchar(20) NOT NULL CHECK (action IN ('LOCK', 'UNLOCK', 'GRANT_ROLE', 'REVOKE_ROLE')),
    role           varchar(20),   -- GRANT_ROLE and REVOKE_ROLE only
    reason         varchar(500),  -- LOCK only
    occurred_at    timestamptz NOT NULL
);

CREATE INDEX idx_user_audit_log_target ON user_audit_log (target_user_id, occurred_at DESC);
