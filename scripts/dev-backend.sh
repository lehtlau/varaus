#!/usr/bin/env bash
# Start the dev database with compose, wait for it, then run the Spring Boot backend.
# Usage: scripts/dev-backend.sh   (from anywhere; Ctrl+C stops the backend, the db keeps running)
# Stop the db with: podman compose -f docker-compose.dev.yml down
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT/docker-compose.dev.yml"

if command -v podman >/dev/null 2>&1; then
  compose() { podman compose -f "$COMPOSE_FILE" "$@"; }
elif docker compose version >/dev/null 2>&1; then
  compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
else
  echo "Neither podman nor docker compose found" >&2
  exit 1
fi

echo "Starting database..."
compose up -d db

echo -n "Waiting for Postgres"
for _ in $(seq 1 30); do
  if compose exec -T db pg_isready -U postgres >/dev/null 2>&1; then
    echo " ready."
    break
  fi
  echo -n "."
  sleep 1
done
compose exec -T db pg_isready -U postgres >/dev/null 2>&1 || {
  echo " Postgres did not become ready in time" >&2
  exit 1
}

echo "Starting backend..."
cd "$ROOT/packages/backend"
exec ./gradlew bootRun
