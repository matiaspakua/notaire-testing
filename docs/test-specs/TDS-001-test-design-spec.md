# Test design specification — TDS-001

| Field | Value |
|-------|-------|
| Document ID | TDS-001 |
| Plan | [MTP-001](../test-plan/MTP-001-master-test-plan.md) |
| Identifier scheme | `TS-nnnn` for a Playwright spec, `TC-CU##` for a business case inside a spec title, Bruno request files for the API suite, `database/checks/*.sql` for schema checks |

## 1. Features covered

Each feature below names the use case, the requirement it implements, the case, and the automated test. The full CU → spec table is generated:

```bash
NOTAIRE_APP_ROOT=/path/to/notaire python3 tools/generate_traceability.py
```

Output: [TRACEABILITY.md](TRACEABILITY.md). Regenerate it when a spec is added. Do not edit the table by hand.

## 2. Case form

A new Playwright spec:

1. File name `e2e/tests/TS-nnnn-<slug>.spec.ts`. `nnnn` is the next free number.
2. Header comment: use case id, level, and what the case asserts.
3. No `test.skip()` without an entry in `tests/test_e2e_reliability.py` when the spec is one of the inventoried gap files.
4. No `waitForTimeout` on the hotspot specs listed in that same guard.
5. Arrange through `e2e/tests/setup/api-helpers.ts` when the screen needs data. Assert through the UI or, for an API contract case, through `page.request` against `/api/v1` on `BASE_URL` (port 3000).
6. Mention the use case id in the file (`CU86`, not a paraphrase) so the matrix can see it.

## 3. Cases added in this cycle

### TC-CU86 — correlative deed number

| Item | Value |
|------|-------|
| Use case | CU86 — Controlar numeración correlativa de escrituras |
| Requirement | A deed linked to a folio takes the next number for that notary, year and protocol. A duplicate is rejected. A gap without a note is rejected. A gap with a note is stored. |
| Spec | `e2e/tests/TS-0160-deed-numbering-correlative.spec.ts` |
| Level | API through the Playwright request client, tagged `@regression`, so `run.sh regression` runs it inside the chromium project |
| Preconditions | Admin session, a new notary, a non-auxiliary folio type, one new folio per attempt, year 2026 |
| Steps | Create number 1 (expect 201). Create number 1 again on another folio of the same notary and year (expect 409). Create number 5 with no notes (expect 400). Create number 2 (expect 201). Create number 5 with a justification note (expect 201). |
| Pass | Each response status matches the table |

The product unit tests (`DeedNumberingUseCaseTest`, `DeedServiceTest`) already exercise the use case when `Deed.idFolio` is set. This case is the missing black-box check that the create request's `idFolio` actually reaches that validation.

### TC-CU74 — performance smoke

| Item | Value |
|------|-------|
| Use case | CU74 — performance |
| Spec | `scripts/perf-smoke.sh` |
| Level | perf-smoke |
| Steps | Login as admin. Time `GET /actuator/health` and the first page of people, budgets, managements and deeds. |
| Pass | HTTP 200 and elapsed time at or under `PERF_SMOKE_MAX_MS` (default 3000). The script prints the measured milliseconds. |

### TC-CU75 — migration V&V

| Item | Value |
|------|-------|
| Use case | CU75 — database management |
| Spec | `database/run.sh` and `database/checks/*.sql` |
| Pass | The runner prints `Database V&V: N passed, 0 failed` |

## 4. Existing design (unchanged)

Playwright specs `TS-0001` through `TS-0159` keep the design already recorded in the product document `docs/300-development/303-testing/E2E-TEST-MAPPING.md`. Where that narrative and a spec disagree, the spec file and `TRACEABILITY.md` win, because the matrix is generated from the spec text.

Bruno requests keep the product collection layout. This repository does not vendor a second copy.

## 5. Traceability rules

| From | To |
|------|----|
| Use case file `CU## – ….md` | Row in `TRACEABILITY.md` |
| Requirement | The use case's "Referencias Cruzadas" (not duplicated here) |
| Test case | Spec header and `test()` title |
| Automated test | The file path in the matrix, or the runner in the "other suite" column for CU74, CU75, CU77 and CU84 |
