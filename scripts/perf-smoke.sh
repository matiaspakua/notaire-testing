#!/usr/bin/env bash
# CU74 performance smoke: one authenticated user, a handful of reads.
# This is not the weekly k6 load test (owned by infrastructure). It records
# the wall time of each call and fails when a call exceeds PERF_SMOKE_MAX_MS.
set -euo pipefail

API="${API_BASE_URL:-http://localhost:8080}"
API="${API%/}"
API="${API%/api/v1}"
MAX_MS="${PERF_SMOKE_MAX_MS:-3000}"
LOGIN_URL="$API/api/v1/users/login"

if ! curl -sf -o /dev/null "$API/actuator/health"; then
    echo "The API is not reachable at $API. Start the backend first." >&2
    exit 1
fi

TOKEN="$(curl -sf -X POST "$LOGIN_URL" \
    -H 'Content-Type: application/json' \
    -d '{"name":"admin","password":"admin"}' \
    | python3 -c 'import json,sys; print(json.load(sys.stdin).get("token") or "")')"
if [ -z "$TOKEN" ]; then
    echo "Could not obtain a JWT from $LOGIN_URL" >&2
    exit 1
fi

fail=0
measure() {
    local name="$1"
    local url="$2"
    local auth="${3:-}"
    local args=(-s -o /dev/null -w '%{http_code} %{time_total}')
    if [ -n "$auth" ]; then
        args+=(-H "Authorization: Bearer $auth")
    fi
    local out code seconds ms
    out="$(curl "${args[@]}" "$url")"
    code="${out%% *}"
    seconds="${out##* }"
    ms="$(python3 -c 'import sys; print(int(round(float(sys.argv[1]) * 1000)))' "$seconds")"
    if [ "$code" = "200" ] && [ "$ms" -le "$MAX_MS" ]; then
        echo "PASS $name HTTP $code ${ms}ms (ceiling ${MAX_MS}ms)"
    else
        echo "FAIL $name HTTP $code ${ms}ms (ceiling ${MAX_MS}ms, expected HTTP 200)"
        fail=1
    fi
}

echo "== CU74 performance smoke (single user)"
measure health "$API/actuator/health"
measure people "$API/api/v1/people?size=20" "$TOKEN"
measure budgets "$API/api/v1/budgets?size=20" "$TOKEN"
measure managements "$API/api/v1/managements?size=20" "$TOKEN"
measure deeds "$API/api/v1/deeds?size=20" "$TOKEN"

if [ "$fail" -ne 0 ]; then
    echo "Performance smoke: FAILED"
    exit 1
fi
echo "Performance smoke: passed"
