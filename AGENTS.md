# Notaire testing: guide for agents

This repository holds the tests that look at Notaire from outside, over HTTP and SQL. [`MODULE.md`](MODULE.md) says what others may rely on and what this one reads from outside. The product and its full rules are in [notaire](https://github.com/matiaspakua/notaire/blob/main/AGENTS.md).

## Where things are

- `e2e/`: Playwright, one spec for each scenario (`TS-nnnn`)
- `integration/`, `database/`: smoke tests and the checks of the database
- `scripts/run.sh <suite>`: runs one suite
- `tests/`: the guards; a new one is also named in `verify.sh`

## How to work

1. Start from an issue, on a branch from an updated `main`.
2. Write the test that fails first, then the change.
3. Run `bash verify.sh`. A change is ready when it passes.
4. Update `MODULE.md` when what others rely on changes.
5. Use Conventional Commits. The product pins this repository by commit, so say in the pull request what it must update.

## Rules

- Never import application code.
- Point the tests only at a test stack, never at an office's installation.
- Fix the cause of a test that fails now and then; do not add retries.
