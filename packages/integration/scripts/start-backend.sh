#!/usr/bin/env bash
# Starts the Postgres container, creates a separate database for the integration tests, builds the
# backend and runs it in the foreground. Playwright runs this as a webServer and stops it when the
# tests finish.
#
# The tests get their own database and port so they never touch the data of a dev backend that may
# be running at the same time. The schema is created fresh (create-drop) and the dev profile seeds it,
# so every run starts from the same data.
#
# Env: BACKEND_PORT (default 8081), INTEGRATION_DB (default varaus_integration)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
COMPOSE_FILE="$ROOT/docker-compose.dev.yml"
BACKEND_PORT="${BACKEND_PORT:-8081}"
DB_NAME="${INTEGRATION_DB:-varaus_integration}"

if command -v podman >/dev/null 2>&1; then
  export PODMAN_COMPOSE_WARNING_LOGS=false
  compose() { podman compose -f "$COMPOSE_FILE" "$@"; }
elif docker compose version >/dev/null 2>&1; then
  compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
else
  echo "Neither podman nor docker compose found" >&2
  exit 1
fi

echo "[integration] Starting database..."
compose up -d db

echo "[integration] Waiting for Postgres..."
for _ in $(seq 1 60); do
  if compose exec -T db pg_isready -U postgres >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
compose exec -T db pg_isready -U postgres >/dev/null 2>&1 || {
  echo "[integration] Postgres did not become ready in time" >&2
  exit 1
}

if ! compose exec -T db psql -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1; then
  echo "[integration] Creating database $DB_NAME"
  compose exec -T db createdb -U postgres "$DB_NAME"
fi

echo "[integration] Building backend..."
cd "$ROOT/packages/backend"
./gradlew -q bootJar
JAR="$(ls build/libs/*.jar | grep -v -- '-plain\.jar$' | head -n 1)"

echo "[integration] Starting backend on port $BACKEND_PORT"
# Run from the repo root so env.properties (JWT secret etc.) is picked up; the environment
# variables below take precedence over it.
cd "$ROOT"
export SERVER_PORT="$BACKEND_PORT"
export DATABASE_URL="jdbc:postgresql://localhost:5432/$DB_NAME"
export DDL_AUTO=create-drop
export PROFILES=dev
exec java -jar "$ROOT/packages/backend/$JAR"
