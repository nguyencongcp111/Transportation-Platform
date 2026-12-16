#!/bin/sh
# Creates the transport-service database and its owner. Runs automatically when the data volume is
# empty; safe to run again by hand on an existing volume:
#   docker compose exec postgres sh /docker-entrypoint-initdb.d/02-transport.sh
set -eu

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER:-postgres}" --dbname postgres -v pw="$TRANSPORT_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE transport_user WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE', :'pw')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'transport_user')
\gexec
SELECT 'CREATE DATABASE transport_db OWNER transport_user'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'transport_db')
\gexec
REVOKE ALL ON DATABASE transport_db FROM PUBLIC;
SQL
