-- Users, their roles (a user may have several) and refresh tokens (stored as SHA-256 hashes).
CREATE TABLE users (
    id            uuid PRIMARY KEY,
    email         varchar(254) NOT NULL UNIQUE,  -- always stored trimmed and lowercased
    password_hash varchar(100) NOT NULL,
    full_name     varchar(100) NOT NULL,
    phone         varchar(20)  UNIQUE,           -- optional; unique when present
    status        varchar(20)  NOT NULL CHECK (status IN ('ACTIVE', 'LOCKED')),
    created_at    timestamptz  NOT NULL,
    updated_at    timestamptz  NOT NULL
);

CREATE TABLE user_roles (
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    role        varchar(20) NOT NULL CHECK (role IN ('CUSTOMER', 'PROVIDER', 'DRIVER', 'ADMIN', 'SUPPORTER')),
    assigned_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role)
);

CREATE TABLE refresh_tokens (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash char(64)    NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);
