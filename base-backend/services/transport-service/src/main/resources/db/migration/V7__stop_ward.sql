-- Ward/commune of a stop. Null for stops created before this column.
ALTER TABLE stop ADD COLUMN ward varchar(100);
DROP INDEX stop_name_province_key;
CREATE UNIQUE INDEX stop_place_key ON stop (name_normalized, coalesce(province, ''), coalesce(ward, ''));
