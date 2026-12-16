-- Transport catalog owned by transport-service. user_id in provider_staff is an identity-service id
-- (no cross-database foreign key).
CREATE TABLE provider (
    id         uuid PRIMARY KEY,
    name       varchar(150) NOT NULL,
    status     varchar(20)  NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'SUSPENDED')),
    phone      varchar(20),
    email      varchar(254),
    created_at timestamptz  NOT NULL,
    updated_at timestamptz  NOT NULL
);

CREATE TABLE provider_staff (
    provider_id uuid        NOT NULL REFERENCES provider (id),
    user_id     uuid        NOT NULL,
    position    varchar(20) NOT NULL CHECK (position IN ('MANAGER', 'STAFF')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (provider_id, user_id)
);

-- Refund rules: [{"hoursBeforeDeparture": 24, "refundPercent": 90}, ...]
CREATE TABLE cancellation_policy (
    id          uuid PRIMARY KEY,
    provider_id uuid        NOT NULL UNIQUE REFERENCES provider (id),
    rules       jsonb       NOT NULL,
    created_at  timestamptz NOT NULL,
    updated_at  timestamptz NOT NULL
);

CREATE TABLE stop (
    id              uuid PRIMARY KEY,
    name            varchar(150) NOT NULL,
    name_normalized varchar(150) NOT NULL,  -- lowercase, without Vietnamese diacritics (TextNormalizer)
    province        varchar(100),
    address         varchar(255),
    created_at      timestamptz  NOT NULL,
    updated_at      timestamptz  NOT NULL
);
CREATE INDEX idx_stop_name_normalized ON stop (name_normalized);

CREATE TABLE route (
    id          uuid PRIMARY KEY,
    provider_id uuid         NOT NULL REFERENCES provider (id),
    name        varchar(150) NOT NULL,
    status      varchar(20)  NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at  timestamptz  NOT NULL,
    updated_at  timestamptz  NOT NULL
);

CREATE TABLE route_stop (
    route_id   uuid     NOT NULL REFERENCES route (id),
    stop_seq   smallint NOT NULL,
    stop_id    uuid     NOT NULL REFERENCES stop (id),
    offset_min int      NOT NULL CHECK (offset_min >= 0),  -- minutes after the trip's departure
    is_pickup  boolean  NOT NULL,
    is_dropoff boolean  NOT NULL,
    PRIMARY KEY (route_id, stop_seq),
    UNIQUE (route_id, stop_id)
);

CREATE TABLE seat_class (
    id          uuid PRIMARY KEY,
    provider_id uuid        NOT NULL REFERENCES provider (id),
    name        varchar(50) NOT NULL,
    amenities   varchar(500),
    created_at  timestamptz NOT NULL,
    updated_at  timestamptz NOT NULL
);

CREATE TABLE vehicle_type (
    id          uuid PRIMARY KEY,
    provider_id uuid         NOT NULL REFERENCES provider (id),
    name        varchar(100) NOT NULL,
    created_at  timestamptz  NOT NULL,
    updated_at  timestamptz  NOT NULL
);

CREATE TABLE vehicle_layout (
    id          uuid PRIMARY KEY,
    provider_id uuid         NOT NULL REFERENCES provider (id),
    name        varchar(100) NOT NULL,
    created_at  timestamptz  NOT NULL,
    updated_at  timestamptz  NOT NULL
);

CREATE TABLE seat (
    id            uuid PRIMARY KEY,
    layout_id     uuid        NOT NULL REFERENCES vehicle_layout (id),
    seat_code     varchar(10) NOT NULL,
    deck          smallint    NOT NULL,
    row_no        smallint    NOT NULL,
    col_no        smallint    NOT NULL,
    seat_class_id uuid        NOT NULL REFERENCES seat_class (id),
    UNIQUE (layout_id, seat_code)
);

CREATE TABLE vehicle (
    id              uuid PRIMARY KEY,
    provider_id     uuid        NOT NULL REFERENCES provider (id),
    vehicle_type_id uuid        NOT NULL REFERENCES vehicle_type (id),
    layout_id       uuid        NOT NULL REFERENCES vehicle_layout (id),
    plate           varchar(20) NOT NULL UNIQUE,
    status          varchar(20) NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
    created_at      timestamptz NOT NULL,
    updated_at      timestamptz NOT NULL
);

CREATE TABLE trip (
    id             uuid PRIMARY KEY,
    provider_id    uuid        NOT NULL REFERENCES provider (id),
    route_id       uuid        NOT NULL REFERENCES route (id),
    vehicle_id     uuid        NOT NULL REFERENCES vehicle (id),
    departure_time timestamptz NOT NULL,  -- departure from the first stop of the route
    status         varchar(20) NOT NULL CHECK (status IN
                       ('DRAFT', 'ON_SALE', 'SALE_CLOSED', 'DEPARTED', 'COMPLETED', 'CANCELLING', 'CANCELLED')),
    created_at     timestamptz NOT NULL,
    updated_at     timestamptz NOT NULL,
    UNIQUE (vehicle_id, departure_time)
);
CREATE INDEX idx_trip_route_departure ON trip (route_id, departure_time);

CREATE TABLE trip_fare (
    trip_id       uuid   NOT NULL REFERENCES trip (id),
    seat_class_id uuid   NOT NULL REFERENCES seat_class (id),
    price         bigint NOT NULL CHECK (price > 0),
    PRIMARY KEY (trip_id, seat_class_id)
);
