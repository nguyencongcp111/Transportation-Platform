#!/bin/sh
# Runs once, when the data volume is empty: creates the identity-service database and its owner.
# Each service owns its database and a dedicated, non-superuser login role.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres -v pw="$IDENTITY_DB_PASSWORD" <<'SQL'
CREATE ROLE identity_user WITH LOGIN PASSWORD :'pw' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE identity_db OWNER identity_user;
REVOKE ALL ON DATABASE identity_db FROM PUBLIC;
SQL
