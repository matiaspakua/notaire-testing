#!/usr/bin/env bash
# Bruno API suite against the product checkout (NOTAIRE_APP_ROOT).
# The collection stays in the product repository (#1190). This runner only invokes it.
set -euo pipefail

APP="${NOTAIRE_APP_ROOT:-}"
if [ -z "$APP" ] || [ ! -d "$APP/backend-api/api-test" ]; then
    echo "Bruno collection not found. Set NOTAIRE_APP_ROOT to a notaire checkout." >&2
    exit 1
fi

API_ORIGIN="${API_BASE_URL:-http://localhost:8080}"
API_ORIGIN="${API_ORIGIN%/}"
API_ORIGIN="${API_ORIGIN%/api/v1}"
LOGIN_URL="$API_ORIGIN/api/v1/users/login"
OUT_DIR="${BRUNO_RESULTS_DIR:-$APP/backend-api/api-test}"

if ! curl -sf -o /dev/null -X POST "$LOGIN_URL" -H 'Content-Type: application/json' -d '{"name":"admin","password":"admin"}'; then
    # curl -f fails on 4xx; distinguish unreachable from a rejected login.
    if ! curl -sf -o /dev/null "$API_ORIGIN/actuator/health"; then
        echo "The API is not reachable at $API_ORIGIN. Start the backend first." >&2
        exit 1
    fi
fi

TOKEN="$(curl -sf -X POST "$LOGIN_URL" \
    -H 'Content-Type: application/json' \
    -d '{"name":"admin","password":"admin"}' \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token") or "")')"
if [ -z "$TOKEN" ]; then
    echo "Could not obtain a JWT from $LOGIN_URL" >&2
    exit 1
fi

cd "$APP/backend-api/api-test"
npx --yes @usebruno/cli run --env Development \
    --env-var "token=$TOKEN" \
    --reporter-junit "$OUT_DIR/bruno-results.xml" \
    --reporter-json "$OUT_DIR/bruno-results.json" \
    --reporter-html "$OUT_DIR/bruno-report.html"
echo "Bruno reports: $OUT_DIR/bruno-results.xml $OUT_DIR/bruno-results.json $OUT_DIR/bruno-report.html"
