# Coverage gaps

Source: `tools/generate_traceability.py` against notaire `main` `74aff6cb64b43b329f8c816d9e62d9acbae10e8c` and this checkout. A use case is "named" when a Playwright spec contains its id, or when the generator attaches a suite row (CU74, CU75, CU77, CU78, CU84).

## Closed in this cycle

| Use case | Gap | What was added |
|----------|-----|----------------|
| CU86 | Specs mentioned the justification note, and unit tests covered the use case, but no black-box check asserted 409 / 400 on create. Create also dropped `idFolio` before validation (issue #2545). | `e2e/tests/TS-0160-deed-numbering-correlative.spec.ts`, tagged `@regression`. Product fix copies `idFolio` before save. Re-run: 1 passed. |
| CU74 | No single-user smoke in this repository. Weekly k6 stays in infrastructure. | `scripts/perf-smoke.sh`. Measured times are in the execution report. |
| CU75 | Database V&V existed but was not in the generated matrix. | Generator row points at `database/checks/*.sql`. Run: 44 passed, 0 failed. |

## Still open

| Use case | Why it is not a new spec here |
|----------|-------------------------------|
| CU88 | Specified assistant. No frontend implementation (`asistente` / assistant search in `frontend/src` returned nothing). Already tracked as product issue #1964 and the active OpenSpec change `feat-1964-ai-assistant`. Not an owner-decision question and not a QA-owned code fix. |

Every other CU01–CU87 id is named by at least one Playwright spec or by a suite row in `TRACEABILITY.md`.

## Not a gap

Bruno (383 requests, product repository) and the backend/frontend unit trees cover the same use cases at other levels. This page does not treat "no second Playwright spec" as a gap when one spec already names the use case.
