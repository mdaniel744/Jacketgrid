#!/usr/bin/env bash
# Runs as a transient, unprivileged user with no production data.
set -euo pipefail
export HOME="$CACHE_DIRECTORY" NEXT_TELEMETRY_DISABLED=1
export npm_config_cache="$HOME/npm" NODE_OPTIONS="--max-old-space-size=2048"
export TURN_DATA="$HOME/seed-$1"
mkdir "$HOME/$1"
cd "$HOME/$1"
tar -xf "$2"
npm ci --include=dev --include=optional --legacy-peer-deps --no-audit --no-fund --loglevel=error
npm test | tail -10
node --import tsx deploy/store.ts
npm run build
test -s .next-jacketgrid/BUILD_ID
test -s public/jacketgrid.svg
echo "JacketGrid build complete."
