# Compatibility

Map of Playwright / database suite tags to Notaire product releases.

| Testing tag / SHA | Notaire release / ref | Notes |
|-------------------|----------------------|-------|
| `testing-v1.0.0` (`e2bfc2720043`) | Notaire `main` after #2515 | First extract pin |
| `testing-v1.0.1` | Notaire `main` after #2516 | COMPATIBILITY and release pin |
| `testing-v1.0.2` | Notaire v0.12.0 | The reusable `e2e.yml` and `database-vv.yml` load again (#4); the auth cookie host comes from `BASE_URL` (#2) |
| `main` (rolling) | Notaire `main` | Development only — callers must still pin a SHA |

Pin Notaire callers to a **commit SHA** of this repository (the peeled SHA of the
release tag), not a floating branch tip, except during active paired development.
