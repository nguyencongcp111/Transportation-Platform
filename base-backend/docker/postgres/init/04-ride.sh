#!/bin/sh
# Creates the ride-service database and its owner. Runs automatically when the data volume is
# empty; safe to run again by hand on an existing volume:
#   docker compose exec postgres sh /docker-entrypoint-initdb.d/04-ride.sh
set -eu

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres -v pw="$RIDE_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE ride_user WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE', :'pw')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ride_user')
\gexec
SELECT 'CREATE DATABASE ride_db OWNER ride_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'ride_db')
\gexec
REVOKE ALL ON DATABASE ride_db FROM PUBLIC;
SQL
