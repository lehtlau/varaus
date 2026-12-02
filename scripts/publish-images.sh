#!/usr/bin/env bash
# Build the backend and frontend images and push them to the Forgejo container registry.
# Usage: scripts/publish-images.sh
# Once: podman login <registry>  (Forgejo access token with package write scope)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REGISTRY="${REGISTRY:-git.llehtinen.duckdns.org}"
OWNER="${OWNER:-lauri}"
TAG="$(git -C "$ROOT" rev-parse --short HEAD)"

if [ -n "$(git -C "$ROOT" status --porcelain)" ]; then
  echo "Warning: uncommitted changes are included in images tagged $TAG" >&2
fi

for svc in backend frontend; do
  image="$REGISTRY/$OWNER/varaus-$svc"
  podman build -t "$image:$TAG" -t "$image:latest" "$ROOT/packages/$svc"
  podman push "$image:$TAG"
  podman push "$image:latest"
done

echo "Pushed $TAG. Deploy: ssh server sudo systemctl restart varaus-backend varaus-frontend"
