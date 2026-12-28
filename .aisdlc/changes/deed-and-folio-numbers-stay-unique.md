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
- `TS-0164`, second test, through the API and **the only part still to build**: the paths of `DeedService.save` on the full
  system. That method changed after the last PostgreSQL run of `notaire`, and this suite is what runs on PostgreSQL there.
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
7. WHEN 20 requests create the same deed number at once on 20 free folios THEN one answers 201 AND 19 answer 409 AND the number is stored once.
8. WHEN a deed is edited to a taken number THEN it answers 409 with that number AND WHEN it is edited without a date THEN it answers 400 AND the deed stays as it was AND the same deed saved unchanged is accepted.
9. WHEN a folio type is moved to the other protocol where its folio number is taken THEN it answers 409 AND the type stays as it was.
10. WHEN two deeds with different numbers ask for one free folio at once THEN one answers 201 AND the other 409 AND WHEN a deed names a folio that does not exist THEN it is refused with a 4xx AND no refused deed is stored.

Scenarios 1 to 3 cover criterion 19 of the intent, with 2, 4, 8, 10 and 18 seen from the page. Scenario 4 covers
criteria 3 and 5. Scenarios 7 to 10 repeat criteria 1, 2, 5, 7, 9 and 18 on the full system. The other criteria are proved in
`notaire`.

## Test plan

| Scenario | Test that proves it | Fails first because |
|---|---|---|
| Scenario 1 | `e2e/tests/TS-0164-deed-number-or-folio-taken.spec.ts` | The taken folio is accepted, and the reason is not in Spanish |
| Scenario 2 | `e2e/tests/TS-0165-folio-and-auxiliary-refusals.spec.ts` | The repeated folio number is saved |
| Scenario 3 | Same file | The dialog has no way to choose another folio |
| Scenario 4 | `database/checks/90_protocol_numbers.sql`, run by `database/run.sh` | The database accepts the duplicates |
| Scenario 5 | The ignored-files check of `database/run.sh` | It reports `R56` as unknown |
| Scenario 6 | `TS-0165`: 50 helper calls for one notary and year all answer 201 | Random numbers collide only sometimes, so this one guards; the build shows the cause by reading the helper |
| Scenario 7 | `TS-0164`, second test: `Promise.all` over 20 `apiPost`, then a search by number that keeps only the deeds of this test, by their text | It may pass at once: it guards the changed `DeedService.save` |
| Scenario 8 | Same test: `apiPut` on `/deeds/{id}`, read back after each step | As above |
| Scenario 9 | Same test: `apiPut` on `/folio-types/{id}`, read back | As above: no test did this over HTTP |
| Scenario 10 | Same test: `Promise.all` over two `apiPost` for one folio, then one with an unknown folio | As above |

The counts of 201 and 409 do not depend on which request comes first. The test checks the status of each answer and tries
nothing twice. The two deeds of scenario 10 use the next number and the one after it, the second with a justification, so
the gap rule refuses neither.

Each spec makes its own notary, folio types and folios, so runs in parallel do not meet. The factory's e2e check runs
the specs on the full system; the build does not run the whole suite.

## Traceability

- Issue #2614 → CU28, CU81, CU86, CU87 → scenarios 1 to 10 → the tests above → commit and pull request made by the factory
  → e2e report.
- Order: this repository merges first, then the pin in `notaire` moves to the new commit. Until `notaire` has V56, the
  new check and specs fail against it, which `COMPATIBILITY.md` says.
- Rollback: pin the previous commit in `notaire`.

## Decision

**Chosen:** two new specs, one SQL check and numbers from the existing `uniqueId()`. Two races run here too, through the
API: the stages of `notaire` have no Docker, so this suite is the PostgreSQL proof of the final commit. The API client can
send 20 requests together, which a page cannot. The other races stay in the integration tests of `notaire`, and there is
one new test, not one per path, because few tests belong at this level. Not chosen: adding the page cases to `TS-0160`,
which tests the API and not the page; and retrying a refused number in the helper, which would hide the refusal that this
change is about.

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
- `tests/test_e2e_reliability.py`
- `COMPATIBILITY.md`

## Open questions

- [not blocking] Who moves the pin in `notaire` after this repository is merged? Default: the Owner, as after the last
  change.
