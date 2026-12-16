-- Per-trip seat inventory. booking-service owns it; trip_id and seat_id are ids from
-- transport-service (no cross-database foreign keys).
CREATE TABLE trip_inventory (
    trip_id              uuid PRIMARY KEY,
    provider_id          uuid        NOT NULL,
    departure_time       timestamptz NOT NULL,
    status               varchar(20) NOT NULL CHECK (status IN ('OPEN', 'SALE_CLOSED', 'CANCELLED')),
    route_stops          jsonb       NOT NULL,  -- snapshot of pickup/drop-off stops at opening
    cancellation_policy  jsonb       NOT NULL,  -- snapshot of the provider's refund rules at opening
    cancellation_id      uuid,
    cancellation_reason  varchar(500),
    cancelled_at         timestamptz,
    cancellation_summary jsonb,
    created_at           timestamptz NOT NULL,
    updated_at           timestamptz NOT NULL
);

CREATE TABLE trip_seat (
    id                uuid PRIMARY KEY,
    trip_id           uuid        NOT NULL REFERENCES trip_inventory (trip_id),
    seat_id           uuid        NOT NULL,
    seat_code         varchar(10) NOT NULL,
    deck              smallint    NOT NULL,
    row_no            smallint    NOT NULL,
    col_no            smallint    NOT NULL,
    seat_class_id     uuid        NOT NULL,
    seat_class_name   varchar(50) NOT NULL,
    price             bigint      NOT NULL CHECK (price > 0),
    status            varchar(20) NOT NULL CHECK (status IN ('AVAILABLE', 'HELD', 'SOLD')),
    inventory_hold_id uuid,
    version           bigint      NOT NULL DEFAULT 0,
    UNIQUE (trip_id, seat_id)
);

CREATE INDEX idx_trip_seat_trip_status ON trip_seat (trip_id, status);
