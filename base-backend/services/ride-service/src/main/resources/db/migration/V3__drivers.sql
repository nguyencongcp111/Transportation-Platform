-- Driver profiles and their vehicle (ADR-003 §5, §7). One profile per user, one vehicle per driver.
CREATE TABLE driver (
    id                      uuid         PRIMARY KEY,
    user_id                 uuid         NOT NULL UNIQUE,
    provider_id             uuid,        -- partner taxi company; always empty in the taxi base (ADR-003 §8)
    full_name               varchar(100) NOT NULL,
    phone                   varchar(11)  NOT NULL,
    license_number          varchar(20)  NOT NULL,
    status                  varchar(20)  NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    rejection_reason        varchar(500),
    availability            varchar(20)  NOT NULL CHECK (availability IN ('OFFLINE', 'AVAILABLE', 'ON_RIDE')),
    submitted_at            timestamptz  NOT NULL,
    reviewed_at             timestamptz,
    reviewed_by             uuid,
    availability_changed_at timestamptz,
    created_at              timestamptz  NOT NULL,
    updated_at              timestamptz  NOT NULL,
    version                 bigint       NOT NULL
);

CREATE INDEX driver_status_submitted_idx ON driver (status, submitted_at);

CREATE TABLE driver_vehicle (
    id               uuid         PRIMARY KEY,
    driver_id        uuid         NOT NULL UNIQUE REFERENCES driver (id),
    plate_display    varchar(20)  NOT NULL,
    plate_normalized varchar(15)  NOT NULL UNIQUE,
    make_model       varchar(100) NOT NULL,
    color            varchar(30)  NOT NULL,
    vehicle_type_id  uuid         NOT NULL REFERENCES taxi_vehicle_type (id),
    status           varchar(20)  NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    created_at       timestamptz  NOT NULL,
    updated_at       timestamptz  NOT NULL
);
