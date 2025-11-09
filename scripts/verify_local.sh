#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3000}"
PORT="${2:-3000}"

echo "[verify_local] Checking dev server on ${BASE_URL}"
if ! curl -fsS --max-time 2 "$BASE_URL" >/dev/null 2>&1; then
  echo "[verify_local] Starting dev server..."
  export NEXT_DISABLE_WEBPACK_CACHE=true
  nohup npm run dev >/tmp/next-dev.log 2>&1 &
  for i in $(seq 1 30); do
    if curl -fsS --max-time 2 "$BASE_URL" >/dev/null 2>&1; then
      echo "[verify_local] Dev server ready: $BASE_URL"
      break
    fi
    sleep 1
  done
fi

echo "[verify_local] Running Playwright E2E (Chromium)"
export BASE_URL="$BASE_URL"
export PUBLIC_LOCATION_DELAY_MIN=1
npm run test:e2e

echo "[verify_local] Done"