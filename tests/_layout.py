"""Resolve testing product root vs adopter checkout for guard tests."""

from __future__ import annotations

import os
from pathlib import Path

TESTS = Path(__file__).resolve().parent
TESTING = TESTS.parent
_PARENT = TESTING.parent
_ENV_APP = os.environ.get("NOTAIRE_APP_ROOT")
_ENV_TEST = os.environ.get("NOTAIRE_TESTING_ROOT")
if _ENV_TEST:
    TESTING = Path(_ENV_TEST).resolve()
REPO_ROOT = Path(_ENV_APP).resolve() if _ENV_APP else (
    _PARENT
    if (_PARENT / "docker-compose.yml").exists()
    or (_PARENT / "docker-compose.prod.yml").exists()
    else TESTING
)
ADOPTER_CHECKOUT = REPO_ROOT != TESTING
NOTAIRE_APP_ROOT = REPO_ROOT
NOTAIRE_TESTING_ROOT = TESTING
