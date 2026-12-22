-- Provider catalog management (Sprint 1, tasks 16-17; plan provider-catalog-implementation-plan.md).

-- C8: coach or limousine, for the vehicle-type filter of task 19.
ALTER TABLE vehicle_type
    ADD COLUMN category varchar(20) NOT NULL DEFAULT 'COACH' CHECK (category IN ('COACH', 'LIMOUSINE'));
UPDATE vehicle_type SET category = 'LIMOUSINE' WHERE name ILIKE '%limousine%';

-- C11: one licence plate per vehicle across the platform, whatever way it is written.
ALTER TABLE vehicle ADD COLUMN plate_normalized varchar(15);
UPDATE vehicle SET plate_normalized = upper(regexp_replace(plate, '[\s.\-]', '', 'g'));
ALTER TABLE vehicle ALTER COLUMN plate_normalized SET NOT NULL;
ALTER TABLE vehicle ADD CONSTRAINT vehicle_plate_normalized_key UNIQUE (plate_normalized);

-- C1: in the MVP a user belongs to at most one provider.
ALTER TABLE provider_staff ADD CONSTRAINT provider_staff_user_id_key UNIQUE (user_id);

-- C8, C9: names are unique within a provider, ignoring case.
CREATE UNIQUE INDEX seat_class_provider_name_key ON seat_class (provider_id, lower(name));
CREATE UNIQUE INDEX vehicle_type_provider_name_key ON vehicle_type (provider_id, lower(name));

-- C3: stops are shared; one stop per normalized name and province.
CREATE UNIQUE INDEX stop_name_province_key ON stop (name_normalized, coalesce(province, ''));
