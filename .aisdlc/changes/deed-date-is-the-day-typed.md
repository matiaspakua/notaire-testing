# The date typed on a deed is the date stored, on every server and in every browser

Issue: NOTA-7 (GitHub issue #2617 of `matiaspakua/notaire`). Use case: CU05, Preparar escritura.

This record covers only what NOTA-7 changes in `notaire-testing`. The full plan is the record in `notaire`,
`docs/openspec/changes/deed-date-is-the-day-typed.md`; it holds the diagnosis, the decision and the threats.

## Why

A server in Argentine time can store the day before the one typed. The end-to-end suite did not guard against it:
the workflow starts the backend, the frontend and the browser with no time zone, and no test types a deed's date
and reads it back. Many tests also take "today" from the UTC day, which is already tomorrow for the office from
21:00 to midnight in Buenos Aires.

## What changes

- **A new e2e, `TS-0161`,** for the date of a deed: typed on the page, read from the API and the page, and kept
  after three saves that do not touch it.
- **The suite runs in two time zones.** The job `e2e-tests` runs its three shards in UTC and in
  America/Argentina/Buenos_Aires. `TZ` is set for the backend, the frontend and Playwright, and
  `playwright.config.ts` takes the browser's `timezoneId` from `E2E_TIMEZONE` (UTC when it is not set).
- **Both zones are required.** Report and artifact names carry the zone, so no shard overwrites another and the merged
  report shows both. The job names "UI E2E Tests (Playwright)" and "Playwright E2E" stay as they are.
- **"Today" is the office's day.** One helper in `e2e/tests/setup/` gives the day in Buenos Aires. It replaces the UTC
  day where a test depends on today; no assertion is weakened, no test is skipped and no retry is added.
- **Documents.** The header of `TS-0103` describes the new form of dates. `TRACEABILITY.md` is generated again with
  `TS-0161`, and `COMPATIBILITY.md` says which `notaire` the suite needs.

Unchanged: the Bruno API suite, the database checks, the number of retries and the timeouts.

Engineering rules: no hot path is touched. The repeated "today" expressions go, replaced by the helper. The bug to pin
is the deed stored a day early (`TS-0161`). The invariant is that the day shown is the day typed, in every zone.

## Acceptance scenarios

1. WHEN a deed is saved on the deeds page with the date 2026-06-16, with the server in Buenos Aires time, THEN the API and the deeds page both give 2026-06-16.
2. WHEN that deed is opened and saved three times without touching the date, in a browser in Buenos Aires, Madrid or UTC, THEN the API and the page still give 2026-06-16.
3. WHEN the whole suite runs with the server and the browser in Buenos Aires time THEN it passes, with the eleven tests that failed on 2026-12-26.
4. WHEN the whole suite runs with the server and the browser in UTC THEN it still passes.
5. WHEN a shard of either zone fails THEN the check "Playwright E2E" fails.

Scenario 1 proves criterion 1 of the intent, scenario 2 criterion 5, and scenarios 3 to 5 criterion 10. The other
criteria are proved in `notaire`.

## Test plan

| Scenario | Test that proves it | Fails first because |
|---|---|---|
| Scenario 1 | `TS-0161-deed-date-calendar-day.spec.ts`, "the typed day is the stored day" | With the server in Buenos Aires time the API gives 2026-06-15 |
| Scenario 2 | The same file, "three saves keep the day", once per browser zone | The old value goes back untouched and the day moves |
| Scenario 3 | The whole Playwright suite with `TZ` and `E2E_TIMEZONE` in Buenos Aires time | Date tests fail in that zone today |
| Scenario 4 | The whole Playwright suite in UTC, as today | It passes today: it guards against a regression |
| Scenario 5 | `tests/test_workflows_parse.py`, new cases: `e2e-tests` has both zones and three shards; the zone reaches backend, frontend and Playwright; artifact and blob file names differ per zone and shard; no leg may fail silently (`continue-on-error`); the merge job still needs `e2e-tests` to succeed | The workflow has no zone today |

`TS-0161` is written first and seen to fail against the application without the fix, with its server in Buenos Aires
time. In UTC scenario 1 passes even with the bug, so a UTC run alone proves nothing for it. The factory's full-system
check runs the suite; the build runs only `TS-0161`, the specs it edits and the workflow test.

## Traceability

- Issue #2617 → CU05 → scenarios 1 to 5 → the tests above → commit and pull request made by the factory → merged
  Playwright report with both zones.
- `TS-0161` → CU05 in `docs/test-specs/TRACEABILITY.md` here and in `E2E-TEST-MAPPING.md` in `notaire`.
- Order: `notaire` pins this repository by commit, so this one merges first and the pin moves after it. Until then the
  pull request in `notaire` runs the older suite.
- Rollback: `notaire` pins the previous commit again. Nothing is stored here.

## Decision

**Chosen:** a time-zone dimension in the existing sharded job, so every test runs in both zones and the merge that fails
closed stays the only judge. Not chosen: a second workflow for Buenos Aires, which copies about 200 lines and can be
left out of the required checks; and only a few date tests in Buenos Aires, because the intent asks for the whole suite.
The cost is three more jobs per run, in parallel, so the wait stays about the same.

## Threats

- A failed Buenos Aires shard could pass unseen, or its report could be overwritten by the UTC one. Every leg is
  required, names carry the zone, and scenario 5 checks both.
- The zone is a fixed value of the matrix, never an input from a caller, so no text reaches the shell through it.
- The change adds no secret, permission or external action to the workflow.

## Write set

- `.aisdlc/changes/deed-date-is-the-day-typed.md`
- `.github/workflows/e2e.yml`
- `e2e/playwright.config.ts`
- `e2e/tests/**`
- `tests/test_workflows_parse.py`
- `docs/test-specs/**`
- `COMPATIBILITY.md`

## Open questions

- [not blocking] Which eleven tests failed on 2026-12-26? No file here records it. Default: the whole suite in Buenos
  Aires time contains them and must pass.
- [not blocking] In which zone does the factory's full-system check run? If only in UTC, scenarios 1 and 3 need a run
  of the workflow's Buenos Aires legs, and the review must say which runs it saw.
