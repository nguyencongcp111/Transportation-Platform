-- Payments of a booking (Coach Booking Design §5.2, §6.6, §8.6). A payment has its own status: a failed or
-- expired one leaves the booking waiting, and the customer may start another.
CREATE TABLE payment (
    id                      uuid PRIMARY KEY,
    seq                     bigint GENERATED ALWAYS AS IDENTITY,  -- order of the attempts
    booking_id              uuid        NOT NULL REFERENCES booking (id),
    method                  varchar(20) NOT NULL CHECK (method = 'QR'),
    amount                  bigint      NOT NULL CHECK (amount > 0),
    status                  varchar(20) NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'EXPIRED')),
    gateway_transaction_ref varchar(100) UNIQUE,                  -- null until the gateway has answered
    qr_payload              varchar(500),
    gateway_deadline        timestamptz NOT NULL,
    paid_at                 timestamptz,
    callback_received_at    timestamptz,
    failure_reason          varchar(100),
    created_at              timestamptz NOT NULL
);

-- One payment at a time per booking.
CREATE UNIQUE INDEX uq_payment_pending ON payment (booking_id) WHERE status = 'PENDING';
CREATE INDEX idx_payment_booking ON payment (booking_id, seq);

-- What was exchanged with the gateway. A repeated callback is recognised by its event id.
CREATE TABLE payment_transaction (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id       uuid        NOT NULL REFERENCES payment (id),
    type             varchar(20) NOT NULL CHECK (type IN ('CREATE_REQUEST', 'CALLBACK')),
    gateway_event_id varchar(100) UNIQUE,
    payload          jsonb       NOT NULL,
    http_status      integer,                                     -- null when the gateway did not answer
    occurred_at      timestamptz NOT NULL
);

CREATE INDEX idx_payment_transaction_payment ON payment_transaction (payment_id);

-- Money to give back (§6.7, §7.5): at most one refund per payment.
CREATE TABLE refund (
    id              uuid PRIMARY KEY,
    payment_id      uuid        NOT NULL UNIQUE REFERENCES payment (id),
    booking_id      uuid        NOT NULL REFERENCES booking (id),
    amount          bigint      NOT NULL CHECK (amount > 0),
    reason          varchar(30) NOT NULL
        CHECK (reason IN ('CUSTOMER_CANCELLATION', 'TRIP_CANCELLED', 'LATE_PAYMENT', 'DUPLICATE_PAYMENT')),
    status          varchar(20) NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'MANUAL_REVIEW')),
    attempt_count   integer     NOT NULL DEFAULT 0,
    next_attempt_at timestamptz NOT NULL,
    lease_until     timestamptz,
    last_error      varchar(500),
    created_at      timestamptz NOT NULL,
    completed_at    timestamptz
);

CREATE INDEX idx_refund_booking ON refund (booking_id);
CREATE INDEX idx_refund_status_next ON refund (status, next_attempt_at);
