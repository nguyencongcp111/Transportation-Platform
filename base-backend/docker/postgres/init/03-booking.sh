#!/bin/sh
# Creates the booking-service database and its owner. Runs automatically when the data volume is
# empty; safe to run again by hand on an existing volume:
#   docker compose exec postgres sh /docker-entrypoint-initdb.d/03-booking.sh
set -eu

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres -v pw="$BOOKING_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE booking_user WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE', :'pw')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'booking_user')
\gexec
SELECT 'CREATE DATABASE booking_db OWNER booking_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'booking_db')
\gexec
REVOKE ALL ON DATABASE booking_db FROM PUBLIC;
SQL
