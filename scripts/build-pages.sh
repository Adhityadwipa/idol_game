#!/usr/bin/env bash
# Build statis untuk GitHub Pages. Route API & proxy Supabase tidak didukung oleh
# ekspor statis, jadi dipindahkan sementara selama build (game berjalan di mode lokal).
set -euo pipefail
cd "$(dirname "$0")/.."
STASH="$(mktemp -d)"
restore() {
  [ -d "$STASH/api" ] && mv "$STASH/api" app/api
  [ -d "$STASH/auth" ] && mv "$STASH/auth" app/auth
  [ -f "$STASH/proxy.ts" ] && mv "$STASH/proxy.ts" proxy.ts
  rm -rf "$STASH"
}
trap restore EXIT
mv app/api "$STASH/api"
mv app/auth "$STASH/auth"
mv proxy.ts "$STASH/proxy.ts"
node scripts/overrides-manifest.mjs
STATIC_EXPORT=1 NEXT_PUBLIC_BASE_PATH="${NEXT_PUBLIC_BASE_PATH:-}" npx next build
touch out/.nojekyll
