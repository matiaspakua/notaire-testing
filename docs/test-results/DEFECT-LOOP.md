# Defect management and feedback loop

The loop for this fleet:

1. **Find.** A suite exits non-zero, or a reviewer sees a use case with no automated check. The execution report records the reporter counts from that run.
2. **Triage.** Decide the owner.
   - A wrong assertion, a stale selector, or a runner bug stays in `notaire-testing`.
   - A product behaviour bug that QA can fix safely becomes a Notaire pull request (Constitution: issue, OpenSpec, tests first, `preflight.sh --full` before push).
   - A defect owned by security or infrastructure is an issue in `matiaspakua/notaire-security` or `matiaspakua/infrastructure`, with the label, the reproduction and the evidence. Those repositories are not edited from this fleet.
   - An owner-decision question is not filed.
3. **Fix.** The smallest change that makes the failing check meaningful.
4. **Re-test.** Re-run the failing command. Record the new counts. Do not copy the counts from the failed run into the pass line.
5. **Regression.** The check stays in a suite that `scripts/run.sh regression`, `api`, `db` or `perf-smoke` already runs, so the next cycle executes it without a special flag.

## Register — cycle 2026-12-06

| ID | Found | Owner | Symptom | Evidence | Fix | Re-test |
|----|-------|-------|---------|----------|-----|---------|
| D1 | 2026-12-06, TS-0160 on notaire `74aff6c` | notaire (QA fix) | `POST /api/v1/deeds` with `idFolio` stored a duplicate number (HTTP 201). `applyCommand` never copied the transient folio id, so `validateNumbering` did not run. | Playwright: expected 409, received 201. Issue [#2545](https://github.com/matiaspakua/notaire/issues/2545). | `DeedOpsAdapter.applyCommand` sets `idFolio` before `save`. Unit test was red (`idFolio` null) then green (3 tests, 0 failures). | Same spec: `1 passed (3.4s)`. The spec is in the chromium project and was not among the 7 failures of the full run. |
| D2 | 2026-12-06, `workspace/stack/native.sh up` as user `ubuntu` | notaire | `initdb` creates a superuser named `ubuntu`. The script connects as `postgres`, then returns early when the server is already up and never creates role `notaire`. | `postgres.log`: `FATAL: role "postgres" does not exist`. Backend log: `FATAL: role "notaire" does not exist`. Issue [#2546](https://github.com/matiaspakua/notaire/issues/2546). | Not changed in this cycle. Workaround: create both roles by hand, then start the jar. Push of a product fix is blocked until `preflight.sh --full` can run (see the execution report). | Not re-tested as a code fix. The stack was brought up with the workaround and the suites above ran against it. |
| D3 | 2026-12-06, Playwright `mobile` project | environment (this VM) | WebKit missing host libraries. | 7 failed, error text `Host system is missing dependencies to run browsers`. | `apt-get install` of the packages Playwright printed. Not a product issue. | `--project=mobile`: `7 passed (8.1s)`. |

No defect in this cycle was owned by `notaire-security` or `infrastructure`.

CU88 stays a product gap already tracked as [#1964](https://github.com/matiaspakua/notaire/issues/1964). It was not re-filed.

## Metrics

Taken from [2026-12-06-execution-report.md](2026-12-06-execution-report.md).

| Loop step | Count this cycle |
|-----------|------------------|
| Suite failures that were product or environment defects | 2 (D1 product, D3 environment). D2 was found while starting the stack, before a suite result. |
| Product fixes re-tested green | 1 (D1) |
| Issues filed on notaire | 2 (#2545, #2546) |
| Issues filed on notaire-security or infrastructure | 0 |
| Regressions added | 1 (`TS-0160`, tag `@regression`, chromium project) |
