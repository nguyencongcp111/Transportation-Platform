-- Why a refresh token was revoked. Only reuse of a ROTATED token signals theft and revokes every session.
ALTER TABLE refresh_tokens
    ADD COLUMN revoked_reason varchar(20)
        CHECK (revoked_reason IN ('ROTATED', 'LOGOUT', 'PASSWORD_CHANGED', 'REUSE_DETECTED', 'ACCOUNT_LOCKED'));
