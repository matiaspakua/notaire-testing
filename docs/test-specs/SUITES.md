# Test suites

One command, from any working directory. The runner loads `testing/.env` when that file exists.

```bash
export NOTAIRE_APP_ROOT=/path/to/notaire
export NOTAIRE_TESTING_ROOT=/path/to/notaire-testing
export E2E_BASE_URL=http://localhost:3000
bash "$NOTAIRE_TESTING_ROOT/scripts/run.sh" --list
```

| Suite | Tag / level | Command | Needs |
|-------|-------------|---------|-------|
| smoke | `@smoke` | `bash scripts/run.sh smoke` | UI on port 3000 |
| regression | Playwright project `chromium` | `bash scripts/run.sh regression` | UI on port 3000 |
| e2e | smoke + health + chromium + mobile | `bash scripts/run.sh e2e` | UI on port 3000 |
| api | Bruno | `bash scripts/run.sh api` | API on port 8080, `NOTAIRE_APP_ROOT` |
| integration | HTTP | `bash scripts/run.sh integration` | API (`BASE_URL`, default port 8080) |
| db | database V&V | `bash scripts/run.sh db` | Docker. `database` is the same suite |
| perf-smoke | CU74 smoke ceiling | `bash scripts/run.sh perf-smoke` | API on port 8080 |

`scripts/test.sh` remains the integration entry point.

Extra Playwright arguments pass through `e2e`, `smoke` and `regression`:

```bash
bash scripts/run.sh e2e tests/TS-0160-deed-numbering-correlative.spec.ts
```

Playwright writes `e2e/test-results/results.xml` (JUnit) and `e2e/playwright-report/` (HTML). Bruno writes `bruno-results.xml`, `bruno-results.json` and `bruno-report.html` into the product `backend-api/api-test` directory. Copy the files you intend to keep into `docs/test-results/` — the Playwright output directories are git-ignored.
