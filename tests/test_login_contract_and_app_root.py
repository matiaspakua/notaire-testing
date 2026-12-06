#!/usr/bin/env python3
"""Guards notaire-testing#6. The login smoke must accept the English `valid` field, and database V&V
must resolve migrations from NOTAIRE_APP_ROOT when that checkout is a sibling.
"""

from __future__ import annotations

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOGIN = ROOT / "integration" / "e2e-login-and-stack.sh"
DATABASE = ROOT / "database" / "run.sh"


class LoginContractTest(unittest.TestCase):
    def test_login_smoke_requires_english_valid_true(self):
        text = LOGIN.read_text(encoding="utf-8")
        self.assertIn('"valid"', text)
        self.assertNotIn('"valido"', text)


class AppRootMigrationsTest(unittest.TestCase):
    def test_database_run_prefers_notaire_app_root(self):
        text = DATABASE.read_text(encoding="utf-8")
        app_root = text.index("NOTAIRE_APP_ROOT")
        relative = text.index("backend-api/src/main/resources/db/migration")
        self.assertLess(app_root, relative)


if __name__ == "__main__":
    unittest.main()
