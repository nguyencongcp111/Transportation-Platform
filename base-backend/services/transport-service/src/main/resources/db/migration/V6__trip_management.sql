-- Trips planned by providers (Sprint 1, task 18; plan trip-management-implementation-plan.md).

-- T5: a weekly schedule creates its DRAFT trips at once; the row records where they came from.
CREATE TABLE trip_schedule (
    id             uuid PRIMARY KEY,
    provider_id    uuid        NOT NULL REFERENCES provider (id),
    route_id       uuid        NOT NULL REFERENCES route (id),
    vehicle_id     uuid        NOT NULL REFERENCES vehicle (id),
    departure_time time        NOT NULL,  -- local time in transport.search.zone
    days_of_week   varchar(7)  NOT NULL,  -- ISO digits, e.g. '135' = Monday, Wednesday, Friday
    start_date     date        NOT NULL,
    end_date       date        NOT NULL,
    created_at     timestamptz NOT NULL,
    CHECK (end_date >= start_date)
);

ALTER TABLE trip
    ADD COLUMN schedule_id        uuid REFERENCES trip_schedule (id),
    -- T8: set before booking-service is called; from then on the sale configuration is frozen.
    ADD COLUMN opening_started_at timestamptz;

CREATE INDEX idx_trip_provider_departure ON trip (provider_id, departure_time);
CREATE INDEX idx_trip_schedule ON trip (schedule_id) WHERE schedule_id IS NOT NULL;
