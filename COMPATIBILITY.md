# Compatibility

Map of Playwright / database suite tags to Notaire product releases.

| Testing tag / SHA | Notaire release / ref | Notes |
|-------------------|----------------------|-------|
| `main` (rolling) | Notaire `main` | Default pin target for development |
| (fill on release) | `vX.Y.Z` | Record after each coordinated release |

Pin Notaire callers to a **commit SHA** of this repository, not a floating branch tip,
except during active development of a paired change.
