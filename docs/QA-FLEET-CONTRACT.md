# QA fleet contract

This repository owns product-level E2E (Playwright), HTTP integration helpers,
database V&V and related tools. Bruno API tests and `pg-integration` stay in the
Notaire product repository (#1190).

## Inputs

| Input | Meaning |
|-------|---------|
| `app-ref` | Git ref/SHA of the application under test |
| `base_url` | Frontend URL (default `http://localhost:3000`) |
| `backend_url` | Backend API URL (default `http://localhost:8080/api/v1`) |
| `testing-ref` | SHA of this repository (must match the workflow pin) |
| `NOTAIRE_APP_ROOT` | Local path to the application checkout |
| `NOTAIRE_TESTING_ROOT` | Local path to this suites checkout |

## Outputs

Reusable workflows report the same required check **job names** as before the
extract (`UI E2E Tests (Playwright)`, `API Tests (Bruno)`, `Database V&V`, …).
