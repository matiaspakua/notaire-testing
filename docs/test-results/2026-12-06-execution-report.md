# Test execution report — 2026-12-06

| Field | Value |
|-------|-------|
| Plan | MTP-001 |
| Product | `matiaspakua/notaire` `main` `74aff6cb64b43b329f8c816d9e62d9acbae10e8c` |
| Product fix under test after the first CU86 failure | `DeedOpsAdapter.applyCommand` copies `idFolio` before save (issue #2545), commit `5c4bfe4` on `cursor/cu86-folio-numbering-cd47`, not pushed. The suites below, except the first TS-0160 run, used that build. After the run, `origin/main` moved to `3ab028c` (pages release-history only, #2543). |
| Browser origin | `http://localhost:3000` |
| API origin | `http://localhost:8080` |
| MFA | `NOTAIRE_MFA_ENCRYPTION_KEY` set on the backend process (base64 of 32 bytes) |
| Rate limit | `NOTAIRE_API_RATE_LIMIT_MAX=20000` |

Counts below are copied from the tool that ran the suite. Raw tails live in `docs/test-results/2026-12-06/`.

## Summary

| Suite | Result | Counts | Duration |
|-------|--------|--------|----------|
| Static guards (`bash verify.sh`) | pass | exit 0 | — |
| Database V&V (`scripts/run.sh db`) | pass | 44 passed, 0 failed | command wall 17.3 s |
| HTTP integration (`scripts/run.sh integration`) | pass | 8 endpoint lines (200/201) plus health, login, anonymous 401, authenticated 200 | command wall 1.5 s |
| Bruno (`scripts/run.sh api`) | pass | 383 requests passed, 655/655 tests | CLI 40710 ms (wall 13:41:05Z–13:41:59Z, includes the CLI install) |
| Performance smoke | pass | 5/5 under 3000 ms | see times below |
| Playwright, all projects | pass after one environment re-run | first run 763 passed, 3 skipped, 7 failed; mobile re-run 7 passed | 10.2 m, then 8.1 s |
| Frontend Vitest | pass | 225 files, 1584 tests | 80.34 s |
| Backend `mvn -pl backend-api test` | pass | 2631 run, 0 failures, 0 errors, 0 skipped | 03:25 min |
| Backend `mvn -pl backend-api test -Ppg-integration` | pass | 26 run, 0 failures, 0 errors, 0 skipped | 48.600 s |

Playwright list before the run: `Total: 773 tests in 108 files` (smoke 68, health 68, chromium 630, mobile 7). 763 + 3 + 7 = 773.

## Performance smoke (CU74)

Ceiling `PERF_SMOKE_MAX_MS=3000`. Single admin user.

| Call | HTTP | Time |
|------|------|------|
| `GET /actuator/health` | 200 | 10 ms |
| `GET /api/v1/people?size=20` | 200 | 27 ms |
| `GET /api/v1/budgets?size=20` | 200 | 19 ms |
| `GET /api/v1/managements?size=20` | 200 | 31 ms |
| `GET /api/v1/deeds?size=20` | 200 | 15 ms |

## Playwright

First command: `BASE_URL=http://localhost:3000 npx playwright test --reporter=line`  
Start `2026-12-06T13:45:28Z`, end `2026-12-06T13:55:43Z`. Reporter: `763 passed (10.2m)`, `3 skipped`, `7 failed`, exit 1.

The 7 failures are the `mobile` project. Each error is `browserType.launch: Executable doesn't exist` and then, after WebKit was downloaded, `Host system is missing dependencies`. No assertion in those specs failed.

Host packages installed from the message Playwright printed: `libevent-2.1-7t64`, `libgstreamer-plugins-base1.0-0`, `libgstreamer-gl1.0-0`, `libgstreamer-plugins-bad1.0-0`, `libavif16`, `libharfbuzz-icu0`, `libwayland-server0`, `libmanette-0.2-0`, `libhyphen0`.

Re-run: `npx playwright test --project=mobile --reporter=line`. Reporter: `7 passed (8.1s)`, exit 0.

The 3 skipped tests were not named by the line reporter. The suite has exactly three unconditional `test.skip` calls (`TS-0014` CU15-GW03, `TS-0016` CU48-GW01, CU48-GW02). Conditional skips did not add to that count.

`TS-0160` (CU86) is in the chromium project of this run (`[766/773]`) and is not in the failed list.

## CU86 before the fix

`npx playwright test tests/TS-0160-deed-numbering-correlative.spec.ts --project=chromium` against the unmodified jar: 1 failed. Expected status 409, received 201 for the duplicate number. After the product fix and a backend restart, the same command: `1 passed (3.4s)`.

## Database V&V

`Database V&V: 44 passed, 0 failed` against migrations from the product checkout. The first attempt failed before any check (`flyway` could not open a TCP connection to the Compose Postgres: connect timed out). Cause on this VM: `iptables-legacy` policy `FORWARD DROP` while Docker was writing nftables rules. After `iptables-legacy -P FORWARD ACCEPT`, the suite passed. That is a host firewall fact, not a migration defect, and it is not filed against `matiaspakua/infrastructure`.

## Not run

| Item | Why |
|------|-----|
| Weekly k6 load test | Script lives in the infrastructure submodule. This cycle ran the QA smoke above. |
| `draclab/ai_sdlc` and `draclab/repolens` | `git ls-remote` returned `Repository not found`. |
| Notaire `preflight.sh --full` | Started 2026-12-06 14:05:33Z on `cursor/cu86-folio-numbering-cd47`. Passed branch naming, OpenSpec plan, architecture drift, version coherence, CU-API matrix, testing inventory, doc traceability, board coherence, Closes guard, owner scripts, agent rules. Failed `commit messages`, `tdd evidence` and `aisdlc gate signal` with `python3: can't open file '.../framework/ai-sdlc/bin/aisdlc': [Errno 2] No such file or directory`. Also failed openspec archive hygiene because the change was still active. The run was stopped after those failures; server-backed suites were not reached. The product branch was not pushed. |

## Artifacts

| File | What it is |
|------|------------|
| `2026-12-06/playwright-full-summary.txt` | Line-reporter tail of the 773-test run |
| `2026-12-06/playwright-mobile-rerun.txt` | Mobile re-run tail |
| `2026-12-06/bruno-results.xml` | Bruno JUnit from the passing run |
