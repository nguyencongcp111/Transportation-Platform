-- Every attempt to give money back through the gateway (Coach Booking Design §5.2, §8.10). All attempts of a refund
-- carry its id as the idempotency key, so repeating one never pays twice.
CREATE TABLE refund_transaction (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    refund_id          uuid        NOT NULL REFERENCES refund (id),
    attempt_no         integer     NOT NULL,
    outcome            varchar(20) NOT NULL CHECK (outcome IN ('SUCCEEDED', 'REFUSED', 'UNAVAILABLE')),
    gateway_refund_ref varchar(100),
    payload            jsonb       NOT NULL,
    occurred_at        timestamptz NOT NULL,
    UNIQUE (refund_id, attempt_no)
);
