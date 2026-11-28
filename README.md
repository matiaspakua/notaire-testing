# notaire-testing

**Release pin:** `testing-v1.0.0` — Notaire consumes this tag (or the matching commit SHA).

Product-level QA suites for [Notaire](https://github.com/matiaspakua/notaire):
Playwright E2E, HTTP integration helpers, database V&V and coverage tooling.

Notaire **pins** reusable workflows from this repository (hybrid C, #2514). Bruno and
`pg-integration` stay in the product repo. See [COMPATIBILITY.md](COMPATIBILITY.md)
and [docs/QA-FLEET-CONTRACT.md](docs/QA-FLEET-CONTRACT.md).

## Guides

| Guide | Answers |
|-------|---------|
| [PREPARATION](docs/PREPARATION.md) | What do I need installed and running first? |
| [CONFIGURATION](docs/CONFIGURATION.md) | Which variables and overrides do I set? |
| [DEFINITION](docs/DEFINITION.md) | What does each suite verify, and where does it touch the application? |
| [OPERATION](docs/OPERATION.md) | How do I run, read, extend and troubleshoot the suites? |

## Local layout

```bash
export NOTAIRE_APP_ROOT=/path/to/notaire
export NOTAIRE_TESTING_ROOT=/path/to/notaire-testing
bash verify.sh
bash "$NOTAIRE_TESTING_ROOT/scripts/run.sh" database
```

## Reusable workflows

| Workflow | Caller pin |
|----------|------------|
| `.github/workflows/e2e.yml` | `matiaspakua/notaire-testing/.github/workflows/e2e.yml@<sha>` |
| `.github/workflows/database-vv.yml` | `matiaspakua/notaire-testing/.github/workflows/database-vv.yml@<sha>` |

Inputs: `app-ref`, `testing-ref`, optional `base_url` / `backend_url` / `app-repository`.

## License

MIT — see [LICENSE](LICENSE).
