-- A customer's temporary hold on seats of one trip (Coach Booking Design §5.2, §6.4, §7.2).
-- The hold's deadline lives here, not on trip_seat: a HELD seat whose hold is no longer ACTIVE, or whose
-- expires_at <= now, counts as free even before the expiry job tidies it up (§6.3).
-- user_id is an id from identity-service (no cross-database foreign key).
CREATE TABLE inventory_hold (
    id          uuid PRIMARY KEY,
    trip_id     uuid        NOT NULL REFERENCES trip_inventory (trip_id),
    user_id     uuid        NOT NULL,
    status      varchar(20) NOT NULL CHECK (status IN ('ACTIVE', 'CONVERTED', 'EXPIRED', 'RELEASED')),
    expires_at  timestamptz NOT NULL,
    seat_count  smallint    NOT NULL CHECK (seat_count > 0),
    created_at  timestamptz NOT NULL
);

-- One ACTIVE hold per customer per trip (§7.2): a new hold releases the old one first.
CREATE UNIQUE INDEX uq_inventory_hold_active ON inventory_hold (trip_id, user_id) WHERE status = 'ACTIVE';

-- For the expiry job: ACTIVE holds past their deadline.
CREATE INDEX idx_inventory_hold_expiry ON inventory_hold (status, expires_at);

ALTER TABLE trip_seat
    ADD CONSTRAINT fk_trip_seat_inventory_hold FOREIGN KEY (inventory_hold_id) REFERENCES inventory_hold (id);
