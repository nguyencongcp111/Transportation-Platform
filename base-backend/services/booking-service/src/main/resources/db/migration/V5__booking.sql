-- A customer's booking of the seats they hold (Coach Booking Design §5.2, §6.5, §8.5).
-- Stops, times, seats and prices are copied: later changes to the trip must not rewrite a booking.
CREATE TABLE booking (
    id                uuid PRIMARY KEY,
    booking_code      varchar(20)  NOT NULL UNIQUE,
    user_id           uuid         NOT NULL,
    trip_id           uuid         NOT NULL REFERENCES trip_inventory (trip_id),
    provider_id       uuid         NOT NULL,
    inventory_hold_id uuid         NOT NULL UNIQUE REFERENCES inventory_hold (id),
    departure_time    timestamptz  NOT NULL,
    pickup_stop_id    uuid         NOT NULL,
    pickup_stop_name  varchar(255) NOT NULL,
    pickup_time       timestamptz  NOT NULL,
    dropoff_stop_id   uuid         NOT NULL,
    dropoff_stop_name varchar(255) NOT NULL,
    dropoff_time      timestamptz  NOT NULL,
    subtotal          bigint       NOT NULL CHECK (subtotal > 0),
    discount_amount   bigint       NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    total_amount      bigint       NOT NULL CHECK (total_amount = subtotal - discount_amount),
    status            varchar(20)  NOT NULL
        CHECK (status IN ('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED', 'CANCELLED')),
    expires_at        timestamptz  NOT NULL,  -- the hold's deadline; paying never extends it
    idempotency_key   uuid         NOT NULL,
    created_at        timestamptz  NOT NULL,
    confirmed_at      timestamptz,
    UNIQUE (user_id, idempotency_key)
);

-- For the expiry job, and for a customer's pending booking on a trip.
CREATE INDEX idx_booking_status_expiry ON booking (status, expires_at);
CREATE INDEX idx_booking_user_trip ON booking (user_id, trip_id);

CREATE TABLE booking_item (
    id              uuid PRIMARY KEY,
    booking_id      uuid         NOT NULL REFERENCES booking (id),
    trip_seat_id    uuid         NOT NULL REFERENCES trip_seat (id),
    seat_code       varchar(10)  NOT NULL,
    seat_class_name varchar(50)  NOT NULL,
    passenger_name  varchar(100) NOT NULL,
    passenger_phone varchar(11),
    price           bigint       NOT NULL CHECK (price > 0),
    ticket_code     varchar(20) UNIQUE,       -- given when the booking is confirmed
    UNIQUE (booking_id, trip_seat_id)
);

CREATE TABLE booking_status_history (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id  uuid        NOT NULL REFERENCES booking (id),
    from_status varchar(20),
    to_status   varchar(20) NOT NULL,
    reason      varchar(50) NOT NULL,
    actor       varchar(50) NOT NULL,
    occurred_at timestamptz NOT NULL
);

CREATE INDEX idx_booking_status_history_booking ON booking_status_history (booking_id);
