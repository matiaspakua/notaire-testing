# Master Test Plan — Notaire QA fleet

| Field | Value |
|-------|-------|
| Document ID | MTP-001 |
| Style | IEEE 829 / ISO/IEC/IEEE 29119-3, adapted to this repository |
| Owner | QA fleet (`matiaspakua/notaire-testing`) |
| System under test | Notaire (`matiaspakua/notaire`), latest `main` |
| Use case authority | Product `docs/100-business/102-use-cases` (CU01–CU88) |
| Product strategy | Product `docs/300-development/303-testing/TEST-PLAN.md` (DOC-TESTPLAN-001, CU76) remains the product-wide strategy. This plan is the QA fleet's execution plan for the suites this repository owns and the suites it drives in the product checkout. |
| Layout | `NOTAIRE_APP_ROOT` = product checkout. `NOTAIRE_TESTING_ROOT` = this checkout. |

## 1. Introduction

### 1.1 Purpose

This plan defines how the QA fleet verifies Notaire: scope, levels, environments, entry and exit criteria, and the risks that change the order of work. It is the entry point for a test cycle. Specs, the traceability matrix, suite runners, execution reports and the defect loop are separate documents so a count cannot rot inside the plan.

### 1.2 Scope

In scope for a cycle run from this repository:

| Level | What | Where it lives | Runner |
|-------|------|----------------|--------|
| Smoke | Tagged health of the CU endpoint matrix | `e2e/tests/TS-0050-*.spec.ts` (`@smoke`) | `scripts/run.sh smoke` |
| Regression | Desktop Playwright project (every spec that is not `@smoke` or `@health`) | `e2e/tests/TS-*.spec.ts` | `scripts/run.sh regression` |
| End-to-end | All Playwright projects (smoke, health, chromium, mobile) | `e2e/` | `scripts/run.sh e2e` |
| API | Bruno collection | `$NOTAIRE_APP_ROOT/backend-api/api-test` | `scripts/run.sh api` |
| Integration | cURL endpoint script plus login/authorization smoke | `integration/` | `scripts/run.sh integration` |
| Database | Empty PostgreSQL 16.15, Flyway, SQL checks | `database/` | `scripts/run.sh db` |
| Performance smoke | Single-user latency ceiling on health and four list endpoints (CU74) | `scripts/perf-smoke.sh` | `scripts/run.sh perf-smoke` |
| Backend unit and integration | JUnit, including Testcontainers when Docker is available | product `backend-api` | `mvn test` in the product checkout |
| Frontend component | Vitest | product `frontend` | `npm test` in `frontend` |

Out of scope for this fleet:

- Retired Swing suite (`e2e-swing/`). It stays on disk and is not wired into a runner.
- Weekly k6 load test and the observability stack. Those belong to `matiaspakua/infrastructure`.
- Security program, SAST policy and gate definitions. Those belong to `matiaspakua/notaire-security`.
- `draclab/*` submodules. They are not reachable from this fleet and are not required to run these suites.
- Production data. Fixtures are synthetic or come from Flyway seed migrations.

### 1.3 Business flows

The cycle follows the notarial case, not a technical layer:

1. Authenticate (CU84, CU78) and reach the dashboard.
2. Prepare a budget and start a management (CU01, CU02).
3. Record people, documents, deeds and payments (CU03–CU18, CU15).
4. Sign, generate and verify a testimony, then register it (CU05–CU12).
5. Administer catalogs, workflows, protocol notebooks and reports (CU20–CU73, CU79–CU87).
6. Enforce deed numbering when a deed is linked to a folio (CU86).
7. Check the schema the case data sits on (CU75) and that a single user can read the main lists inside a smoke ceiling (CU74).

CU88 (local AI assistant) is specified and has no implementation in the frontend tree. It is a product gap, not a suite this cycle can execute. CU77 monitoring beyond the health probe belongs to infrastructure.

## 2. Test items

- Next.js UI at `BASE_URL=http://localhost:3000` (the only browser origin CORS allows by default).
- Spring API at `http://localhost:8080`.
- PostgreSQL 16 used by that API, and a second empty PostgreSQL 16.15 used only by database V&V.
- Flyway migrations under `$NOTAIRE_APP_ROOT/backend-api/src/main/resources/db/migration`, mounted read-only.

## 3. Approach

Black box for everything this repository owns: HTTP, SQL and the browser. No spec imports `frontend/` or `backend-api` sources. The product's own JUnit and Vitest trees are executed as part of the cycle and are not copied here.

Order inside a cycle, so a dead stack is not mistaken for a product failure:

1. Static guards in this repository (`verify.sh`).
2. Database V&V (Docker only; does not need the application).
3. Start the product stack (PostgreSQL, backend, frontend). `NOTAIRE_MFA_ENCRYPTION_KEY` must be set or the MFA spec cannot enrol.
4. Integration smoke, then Bruno, then performance smoke.
5. Playwright smoke, then the full Playwright run.
6. Backend `mvn test` and frontend Vitest, after the stack is no longer required, so the machine is not running both at once.
7. Write the execution report from the tool output. Re-run any spec that failed after its fix.

## 4. Entry criteria

- `NOTAIRE_APP_ROOT` points at the product commit under test (latest `main` unless the cycle says otherwise).
- `NOTAIRE_TESTING_ROOT` points at this checkout.
- Java 26, Node 22, Docker, and the Playwright browser build are installed for the levels that need them.
- The MFA key is base64 of 32 bytes. The API rate-limit ceiling is raised for the Playwright run (`NOTAIRE_API_RATE_LIMIT_MAX`, the product default of 2000 is too low for one shared admin user).

## 5. Exit criteria

- Every suite in section 1.2 has been executed or has a recorded blocker (tool missing, dependency not reachable). A skipped suite is not a pass.
- The execution report states pass, fail and skip counts taken from that run's reporter output, with durations.
- Every failure is in the defect register: test defect fixed here, product defect fixed in a Notaire pull request when the change is safe, or an issue in the owning repository when the fix belongs to another fleet.
- A fix is followed by a re-run of the failing spec and by keeping that spec in the regression project.
- No number in the report is copied from a previous cycle.

## 6. Environments

| Name | Use |
|------|-----|
| Local VM | This cycle. Native PostgreSQL 16 or Docker, backend on 8080, frontend on 3000. |
| Database V&V | Throwaway Compose project `notaire-db-vv-*`. No host port. Images `postgres:16.15` and `flyway/flyway:12.4.0`. |
| CI | Reusable workflows pinned by SHA. Not the primary evidence for this cycle. |

Browser origin for Playwright is `http://localhost:3000`.

## 7. Risks

| Risk | Effect | Mitigation |
|------|--------|------------|
| CORS allow-list is localhost:3000 | A test pointed at another origin fails login | `E2E_BASE_URL` / Playwright `BASE_URL` stay on port 3000 |
| MFA key unset | TS-0046 cannot enrol | Export `NOTAIRE_MFA_ENCRYPTION_KEY` before the backend starts |
| Rate limit 2000/min | Playwright receives 429 | `NOTAIRE_API_RATE_LIMIT_MAX=20000` for the cycle |
| `native.sh` as a non-root user | `initdb` creates a superuser named after the OS user, then the script waits for role `postgres` | Create role `postgres` before retrying, and record the defect |
| Docker daemon not supervised by systemd | Database V&V cannot start | Start `dockerd` in this VM before `run.sh db` |
| CU88 unimplemented | No assistant spec can pass | Recorded as a product gap, not executed |
| k6 script lives in the infrastructure submodule | Full load test is not run here | Performance smoke only; load test stays with infrastructure |

## 8. Deliverables of a cycle

| ID | Document |
|----|----------|
| MTP-001 | This plan |
| TDS-001 | `docs/test-specs/TDS-001-test-design-spec.md` |
| Matrix | `docs/test-specs/TRACEABILITY.md` (generated) |
| Suites | `docs/test-specs/SUITES.md` |
| Results | `docs/test-results/<date>-execution-report.md` |
| Defects | `docs/test-results/DEFECT-LOOP.md` |

## 9. Approval

The cycle is complete when the exit criteria hold and the execution report in this repository matches the reporters on disk. A release tag of this repository (`testing-vX.Y.Z`) is cut only after that report shows the suites that the tag claims to run.
