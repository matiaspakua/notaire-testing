#!/usr/bin/env bash
# Verifies this testing product (standalone or checked out under testing/).
# TESTING_APP_SEAM: NOTAIRE_APP_ROOT / NOTAIRE_TESTING_ROOT resolve the adopter checkout.
set -euo pipefail
TESTING="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export NOTAIRE_TESTING_ROOT="${NOTAIRE_TESTING_ROOT:-$TESTING}"
if [ -z "${NOTAIRE_APP_ROOT:-}" ]; then
  parent="$(cd "$TESTING/.." && pwd)"
  # TESTING_APP_SEAM: adopter detection via compose markers next to a submodule-style checkout
  if [ -f "$parent/docker-compose.yml" ] || [ -f "$parent/docker-compose.prod.yml" ]; then
    export NOTAIRE_APP_ROOT="$parent"
  else
    export NOTAIRE_APP_ROOT="$TESTING"
  fi
fi
cd "$TESTING"

if [ -d e2e/node_modules ]; then
  (cd e2e && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint . --max-warnings=0)
else
  echo "skip e2e tsc/eslint (no node_modules; run npm ci in e2e/ for full verify)"
fi
python3 tests/test_login_contract_and_app_root.py
python3 tests/test_testing_standalone.py
python3 tests/test_e2e_reliability.py
python3 tests/test_generate_e2e_coverage_report.py
python3 tests/test_workflows_parse.py
