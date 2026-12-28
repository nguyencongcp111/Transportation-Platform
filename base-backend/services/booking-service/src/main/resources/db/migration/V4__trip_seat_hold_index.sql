-- Releasing and expiring a hold find its seats by hold id; most seats have none.
CREATE INDEX idx_trip_seat_hold ON trip_seat (inventory_hold_id) WHERE inventory_hold_id IS NOT NULL;
