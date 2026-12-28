# A budget is never paid above its total, and an agreed total stays fixed

Issue: NOTA-6 (GitHub issue #2616 of `matiaspakua/notaire`). Use cases: CU15, Procesar pago; CU45, Modificar
presupuesto; CU71, Gestión de items.

This record covers only what NOTA-6 changes in `notaire-testing`. The full plan is the record in `notaire`,
`docs/openspec/changes/paid-never-above-agreed-total.md`; it holds the diagnosis, the decision and the threats.

## Why

No end-to-end test edits a payment above the balance, and none creates an agreed budget. The office could record too
much money, or change an agreed price, and this suite would stay green.

## What changes

- **`TS-0162`, a refused payment edit.** A budget of 100 paid with 100; the payment is edited to 999 on the payments
  page; the page shows the reason and the payment is still 100.
- **`TS-0163`, agree, reopen, agree again.** An agreed budget offers no item change on the budgets page and says why, in
  Spanish and in English. Set back to PENDIENTE, its items change; approved again, the new total is fixed.
- **Helpers.** `e2e/tests/setup/api-helpers.ts` gets only what the two tests lack, such as an item linked to a budget.
  The existing helpers keep their defaults.
- **Documents.** `TRACEABILITY.md` is generated again with both tests, and `COMPATIBILITY.md` says which `notaire` the
  suite needs.

Unchanged: every existing test. `TS-0095` answers a 409 without a rule code and must still see the server's message. The
Bruno API suite, the database checks, the number of retries and the timeouts stay as they are.

Engineering rules: no hot path is touched. Nothing can go, because no existing test covers these flows. The bugs to pin
are the edit above the balance (`TS-0162`) and the agreed price that changes (`TS-0163`). The invariants are that the
paid sum never passes the total and that an agreed total does not move.

## Acceptance scenarios

1. WHEN a budget of 100 paid with 100 has its payment edited to 999 on the payments page THEN the page shows the reason AND the API still gives a payment of 100.
2. WHEN an agreed budget is opened on the budgets page THEN no item change is offered AND the reason is shown, in Spanish and in English.
3. WHEN that budget is set back to PENDIENTE THEN an item can be added AND the total changes.
4. WHEN it is approved again and an item change is sent to the API THEN the answer is 409 with the standard error body AND the new total is unchanged.

Scenario 1 proves criteria 1 and 6 of the intent on the page, scenario 2 criterion 19, and scenarios 3 and 4 criteria 7
and 9. The other criteria are proved in `notaire`.

## Test plan

| Scenario | Test that proves it | Fails first because |
|---|---|---|
| Scenario 1 | `TS-0162-payment-edit-above-balance.spec.ts` | The edit is accepted and 999 is stored |
| Scenario 2 | `TS-0163-agreed-budget-reopen.spec.ts`, "an agreed budget offers no item change", once per language | The controls are offered |
| Scenario 3 | The same file, "reopening frees the items" | It passes today: it guards against a lock that never opens |
| Scenario 4 | The same file, "the new total is fixed" | The change is accepted |

Both are written first and seen to fail against the application without the change. Each test creates its own person,
budget and payment, so the order of the tests does not matter. No test is skipped and no retry is added. The factory's
full-system check runs the suite; the build runs only these two files.

## Traceability

- Issue #2616 → CU15, CU45, CU71 → scenarios 1 to 4 → the tests above → commit and pull request made by the factory →
  merged Playwright report.
- `TS-0162` → CU15, `TS-0163` → CU45 and CU71, in `docs/test-specs/TRACEABILITY.md` here and in `E2E-TEST-MAPPING.md`
  in `notaire`.
- Order: `notaire` pins this repository by commit, so this one merges first and the pin moves after it. Until then the
  pull request in `notaire` runs the older suite.
- Rollback: `notaire` pins the previous commit again. Nothing is stored here.

## Decision

**Chosen:** two browser tests for the two flows a person sees, with the data prepared through the API. Not chosen: a
browser test of simultaneous payments, because timing in a browser proves nothing about the lock, and the PostgreSQL
tests in `notaire` force both orders; and mocked answers as in `TS-0095`, because they would pass without the rule.

## Threats

- A test could pass because the page hides a control while the API still accepts the change. Scenario 4 calls the API
  itself, and scenario 1 reads the stored payment.
- Test data holds only invented names and amounts. The change adds no secret, permission or outside action.

## Write set

- `.aisdlc/changes/paid-never-above-agreed-total.md`
- `e2e/tests/**`
- `docs/test-specs/**`
- `COMPATIBILITY.md`

## Open questions

- [not blocking] Who moves the pin of this repository in `notaire` after the merge? Default: the same person who merges
  both pull requests.
