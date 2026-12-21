-- Local demo data (profile "local" only): driver@demo.local (identity user ...a003) is an approved platform
-- driver with one TAXI_4 vehicle (ADR-003 §11). Safe to run again: existing rows are left untouched.
INSERT INTO driver (id, user_id, provider_id, full_name, phone, license_number, status, rejection_reason,
                    availability, submitted_at, reviewed_at, reviewed_by, availability_changed_at,
                    created_at, updated_at, version)
VALUES ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000a003', NULL, 'Tài xế Demo',
        '0900000003', 'GPLX-DEMO-01', 'APPROVED', NULL, 'OFFLINE', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
        '00000000-0000-0000-0000-00000000a004', NULL, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0)
ON CONFLICT DO NOTHING;

INSERT INTO driver_vehicle (id, driver_id, plate_display, plate_normalized, make_model, color, vehicle_type_id,
                            status, created_at, updated_at)
SELECT '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1', '30A-123.45', '30A12345',
       'Toyota Vios', 'Trắng', t.id, 'APPROVED', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'
FROM taxi_vehicle_type t
WHERE t.code = 'TAXI_4'
ON CONFLICT DO NOTHING;
