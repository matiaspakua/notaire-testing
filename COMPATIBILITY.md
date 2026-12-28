# Compatibility

Map of Playwright / database suite tags to Notaire product releases.

| Testing tag / SHA | Notaire release / ref | Notes |
|-------------------|----------------------|-------|
| `testing-v1.0.0` (`e2bfc2720043`) | Notaire `main` after #2515 | First extract pin |
| `testing-v1.0.1` | Notaire `main` after #2516 | COMPATIBILITY and release pin |
| `testing-v1.0.2` | Notaire v0.12.0 | The reusable `e2e.yml` and `database-vv.yml` load again (#4); the auth cookie host comes from `BASE_URL` (#2) |
| `testing-v1.1.0` | Notaire `main` `74aff6cb64b4` and the CU86 create-path fix (#2545) | Traceability, suite runners (`smoke`, `regression`, `api`, `db`, `perf-smoke`), `TS-0160`. Database V&V 44/44 on that main. |
| `main` (rolling) | Notaire `main` | Development only — callers must still pin a SHA |
| this change (#2617) | Notaire with calendar-day API (`yyyy-MM-dd`) | Suite runs in UTC and America/Argentina/Buenos_Aires; `TS-0161` needs the server that stores the typed day |
| this change (#2616) | Notaire with budget money rules | `TS-0162` edits a payment above the balance; `TS-0163` agrees, reopens and agrees a budget again |
| this change (#2614) | Notaire with protocol number rules (V56) | `TS-0164` and `TS-0165` show a taken deed or folio number; `90_protocol_numbers.sql` asks the database to refuse a duplicate |

Pin Notaire callers to a **commit SHA** of this repository (the peeled SHA of the
release tag), not a floating branch tip, except during active paired development.
