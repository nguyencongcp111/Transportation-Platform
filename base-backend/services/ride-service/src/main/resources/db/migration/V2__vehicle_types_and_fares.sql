-- Platform standard taxi vehicle types and their versioned fare rules (ADR-003 §6, D4, D9).
CREATE TABLE taxi_vehicle_type (
    id         uuid PRIMARY KEY,
    code       varchar(20) NOT NULL UNIQUE,
    name       varchar(50) NOT NULL,
    seat_count int         NOT NULL CHECK (seat_count > 0),
    is_active  boolean     NOT NULL
);

-- A fare change adds a version; versions are never edited or deleted. The current rule is the highest version.
CREATE TABLE fare_rule (
    id               uuid        PRIMARY KEY,
    vehicle_type_id  uuid        NOT NULL REFERENCES taxi_vehicle_type (id),
    version          int         NOT NULL CHECK (version > 0),
    base_fare        bigint      NOT NULL CHECK (base_fare >= 0),
    price_per_km     bigint      NOT NULL CHECK (price_per_km >= 0),
    price_per_minute bigint      NOT NULL CHECK (price_per_minute >= 0),
    minimum_fare     bigint      NOT NULL CHECK (minimum_fare > 0),
    effective_from   timestamptz NOT NULL,
    created_by       uuid,
    created_at       timestamptz NOT NULL,
    UNIQUE (vehicle_type_id, version)
);

INSERT INTO taxi_vehicle_type (id, code, name, seat_count, is_active) VALUES
    ('00000000-0000-0000-0000-000000007004', 'TAXI_4', 'Taxi 4 chỗ', 4, true),
    ('00000000-0000-0000-0000-000000007007', 'TAXI_7', 'Taxi 7 chỗ', 7, true);

INSERT INTO fare_rule (id, vehicle_type_id, version, base_fare, price_per_km, price_per_minute, minimum_fare,
                       effective_from, created_by, created_at) VALUES
    ('00000000-0000-0000-0000-000000007104', '00000000-0000-0000-0000-000000007004', 1, 12000, 11000, 500, 25000,
     '2026-01-01T00:00:00Z', NULL, '2026-01-01T00:00:00Z'),
    ('00000000-0000-0000-0000-000000007107', '00000000-0000-0000-0000-000000007007', 1, 15000, 14000, 600, 30000,
     '2026-01-01T00:00:00Z', NULL, '2026-01-01T00:00:00Z');
