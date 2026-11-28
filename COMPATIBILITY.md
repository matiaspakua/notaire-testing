# Compatibility

Map of Playwright / database suite tags to Notaire product releases.

| Testing tag / SHA | Notaire release / ref | Notes |
|-------------------|----------------------|-------|
| `testing-v1.0.0` (`e2bfc2720043`) | Notaire `main` after #2515 | First extract pin |
| `main` (rolling) | Notaire `main` | Development only — callers must still pin a SHA |

Pin Notaire callers to a **commit SHA** of this repository (the peeled SHA of the
release tag), not a floating branch tip, except during active paired development.
