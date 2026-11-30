# Assess the four-repository split (notaire-testing: measured, not changed)

Issue: #NT-2 (factory intent NT-2; no GitHub issue exists for it, see the notaire record's Open questions)

## Why

Intent NT-2 audits the split of the Notaire system into four repositories (notaire, infrastructure,
notaire-security, notaire-testing) and publishes the result in notaire. notaire-testing is one of the four:
the end-to-end, integration and database test suites, pinned by notaire through reusable workflows (not a submodule; `notaire/testing/` is a stub). The full plan, with its checker, report, scenarios and tests, is the notaire change record
`notaire/.aisdlc/changes/repo-split-assessment.md`. This record covers only what NT-2 does in notaire-testing.

Measured at base `9ee236dbc851`: `bash verify.sh` exits 0 standalone with skipped=4. The intent's author saw
skipped=0 when the same suite runs as part of notaire. A test that runs in only one of the two
modes is not checked in the other.

## What changes

- No product, test or workflow file of notaire-testing changes. NT-2 reads notaire-testing and measures it: its `bash verify.sh`
  output, its skip count in both modes, its pin in notaire (reusable-workflow pin, no gitlink (ADR-S1 in the report decides whether it becomes a submodule)) and every path it references. The
  broken-path checker `notaire/workspace/sdlc/check-broken-paths.py --repo notaire-testing=../notaire-testing` scans it.
- The findings go into `notaire/docs/300-development/REPO-SPLIT-ASSESSMENT.md`, each with `file:line`
  and a child intent. Fixes belong to that child intent (NT-6 notaire-testing), not to NT-2.
- This plan stage adds only this record and `.aisdlc/aisdlc.toml`, the minimal profile that makes
  `aisdlc gate plan` runnable here. The factory's setup could not scaffold it (`aisdlc init` ran without
  `--name`).

## Acceptance scenarios

1. WHEN `aisdlc gate plan` runs in notaire-testing THEN it finds `.aisdlc/aisdlc.toml` and passes on this record.
2. WHEN NT-2 is delivered THEN `git diff 9ee236dbc851 -- . ':!.aisdlc'` in notaire-testing is empty: nothing outside
   `.aisdlc/` changes.
3. WHEN `bash verify.sh` runs in notaire-testing after NT-2 THEN it exits 0, as at the base, and the report records its
   exact command, output and skip count.
4. WHEN the report's skip table is read THEN notaire-testing has a standalone count (4 at the base) and an
   as-submodule count (seen: 0), and every test that runs in only one mode is named.
5. WHEN the checker scans notaire-testing THEN every finding in notaire-testing appears in the report with `file:line` and maps to
   the notaire-testing child intent or to `cross-repo-refs`, or it is a follow-up with a reason.

## Test plan

| Scenario | Proof | Where |
|---|---|---|
| 1 | `aisdlc gate plan` (plan gate, exit 0) | notaire-testing |
| 2 | `git diff --stat 9ee236dbc851 -- . ':!.aisdlc'` is empty (review check) | notaire-testing |
| 3 | `bash verify.sh` exits 0 (the repository's test command, unchanged) | notaire-testing |
| 4 | `test_skip_table_has_both_modes_per_satellite` | `notaire/docs/tests/test_repo_split_assessment.py` |
| 5 | `test_every_finding_has_file_line_and_one_child_intent`, plus the checker tests in `notaire/workspace/tests/test_check_broken_paths.py` | notaire |

No new test lives in notaire-testing, because NT-2 adds no behaviour here. The tests that prove scenarios 4 and 5 are
written first in notaire, as its record's test plan says.

## Traceability

| Item | Reference |
|---|---|
| Intent | NT-2 (factory), vault key `4af95565-NT-2` |
| Full plan | `notaire/.aisdlc/changes/repo-split-assessment.md` |
| Base commit | notaire-testing `9ee236dbc851` |
| Pin in notaire | reusable-workflow pin, no gitlink (ADR-S1 in the report decides whether it becomes a submodule) |
| Child intent for fixes | NT-6 notaire-testing (mapping assumed until confirmed; see the notaire record) |
| Commits / PR / release | Filled by the factory at deliver. |
