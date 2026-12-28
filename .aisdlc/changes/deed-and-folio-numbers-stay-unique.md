# Deed numbers, folio numbers and a folio's deed stay unique and are never lost

Issue: NOTA-4 (GitHub issue #2614 of `matiaspakua/notaire`). Use cases: CU28, CU81, CU86, CU87.
This record covers only what changes in `notaire-testing`. The full plan is the record in `notaire`,
`docs/openspec/changes/deed-and-folio-numbers-stay-unique.md`.

## Why

Notaire will refuse a repeated deed or folio number and a folio that is already taken, and its database will enforce it.
A person sees the refusal on three pages, so it needs an end-to-end test on the full system. The database suite must
prove the rule on a migrated database, and it fails on any rollback script it does not know. The helpers also pick folio
numbers at random for one notary and year, which the new rule would refuse now and then.

## What changes

- `TS-0164` (CU86, CU87): on the deeds page, a taken number and then a taken folio are refused with the reason. The typed
  text stays, and the corrected deed is saved.
- `TS-0165` (CU28, CU81): on the folios page, a repeated folio number is refused and corrected. On the auxiliary protocol
  page, a folio taken meanwhile is refused; the text stays and the deed starts on another folio. A linked folio offers no
  delete.
- `database/checks/90_protocol_numbers.sql`: writes duplicates inside a transaction that is rolled back and reports
  whether the database refused them. The scopes that may repeat a number are accepted.
- `database/run.sh`: `R56__protocol_number_rules.sql` joins the known rollback scripts.
- `createFolio` and the seed of `global-setup.ts` take their folio number from `uniqueId()`, not from `Math.random()`.
- `COMPATIBILITY.md` gets a row, and `docs/test-specs/TRACEABILITY.md` is generated again.

Unchanged: the runner, the workflows, `verify.sh` and the existing specs. `TS-0081`, `TS-0136` and `TS-0160` must pass as
they are.

Engineering rules: there is no hot path. The random numbers are the code that goes. The bug pinned here is a helper that
can pick the same folio number twice. The invariant is that two helper calls in one run never return the same number for
one notary and year.

## Acceptance scenarios

1. WHEN a deed is saved with a taken number or a taken folio THEN the deeds page shows the reason and keeps the typed data AND the corrected deed is saved.
2. WHEN a folio is saved with a taken number THEN the folios page shows the reason and keeps the typed data AND the corrected folio is saved.
3. WHEN an auxiliary deed is started on a folio taken meanwhile THEN the page shows the reason and keeps the text AND the deed starts on another folio.
4. WHEN duplicates are written directly in a migrated database THEN it refuses them AND accepts the same number for another notary, year or protocol.
5. WHEN the database suite lists the SQL files that Flyway ignores THEN `R56__protocol_number_rules.sql` is among the known ones.
6. WHEN the helpers create many folios for one notary and year THEN no number repeats.

Scenarios 1 to 3 cover criterion 19 of the intent, with 2, 4, 8, 10 and 18 seen from the page. Scenario 4 covers
criteria 3 and 5. The other criteria are proved in `notaire`.

## Test plan

| Scenario | Test that proves it | Fails first because |
|---|---|---|
| Scenario 1 | `e2e/tests/TS-0164-deed-number-or-folio-taken.spec.ts` | The taken folio is accepted, and the reason is not in Spanish |
| Scenario 2 | `e2e/tests/TS-0165-folio-and-auxiliary-refusals.spec.ts` | The repeated folio number is saved |
| Scenario 3 | Same file | The dialog has no way to choose another folio |
| Scenario 4 | `database/checks/90_protocol_numbers.sql`, run by `database/run.sh` | The database accepts the duplicates |
| Scenario 5 | The ignored-files check of `database/run.sh` | It reports `R56` as unknown |
| Scenario 6 | `TS-0165`: 50 helper calls for one notary and year all answer 201 | Random numbers collide only sometimes, so this one guards; the build shows the cause by reading the helper |

Each spec makes its own notary, folio types and folios, so runs in parallel do not meet. The factory's e2e check runs
the specs on the full system; the build does not run the whole suite.

## Traceability

- Issue #2614 → CU28, CU81, CU86, CU87 → scenarios 1 to 6 → the tests above → commit and pull request made by the factory
  → e2e report.
- Order: this repository merges first, then the pin in `notaire` moves to the new commit. Until `notaire` has V56, the
  new check and specs fail against it, which `COMPATIBILITY.md` says.
- Rollback: pin the previous commit in `notaire`.

## Decision

**Chosen:** two new specs, one SQL check and numbers from the existing `uniqueId()`. Races between requests are not
tested here: a browser cannot release 20 requests together reliably, and the integration tests in `notaire` do it on
PostgreSQL. Not chosen: adding the cases to `TS-0160`, which tests the API and not the page; and retrying a refused
number in the helper, which would hide the refusal that this change is about.

## Threats

- The SQL check writes to a database. It runs only in the throwaway container of `database/run.sh`, inside a transaction
  that is rolled back.
- The specs use invented people and texts, and no secrets.
- A known-scripts list that is too wide would hide an unexpected SQL file. Only the exact name of `R56` is added.

## Write set

- `.aisdlc/changes/deed-and-folio-numbers-stay-unique.md`
- `e2e/tests/**`
- `database/run.sh`
- `database/checks/90_protocol_numbers.sql`
- `docs/test-specs/**`
- `COMPATIBILITY.md`

## Open questions

- [not blocking] Who moves the pin in `notaire` after this repository is merged? Default: the Owner, as after the last
  change.
