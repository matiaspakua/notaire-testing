#!/usr/bin/env python3
"""
Every workflow of this repository is valid YAML with an `on:` and `jobs:` mapping.

Bug of 2026-12-05: e2e.yml and database-vv.yml had an unquoted `description: … (must match the uses: pin)`.
YAML read `uses: pin` as a mapping, so GitHub refused both reusable workflows ("workflow file issue") and every
caller pinned to them failed, while this repository's own CI passed. Run with: python3 tests/test_workflows_parse.py
"""
import unittest
from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parent.parent / ".github" / "workflows"


def problems(text: str) -> list[str]:
    """What keeps one workflow from loading: a YAML error, or a missing `on`/`jobs` mapping."""
    try:
        doc = yaml.safe_load(text)
    except yaml.YAMLError as error:
        return [f"not YAML: {str(error).splitlines()[0]}"]
    if not isinstance(doc, dict):
        return ["not a mapping"]
    # PyYAML reads the bare key `on` as the boolean True.
    found = []
    if "on" not in doc and True not in doc:
        found.append("no on:")
    if not isinstance(doc.get("jobs"), dict):
        found.append("no jobs:")
    return found


class WorkflowsParse(unittest.TestCase):
    def test_every_workflow_loads(self):
        files = sorted(WORKFLOWS.glob("*.yml"))
        self.assertTrue(files, f"no workflow under {WORKFLOWS}")
        offenders = {f.name: p for f in files if (p := problems(f.read_text(encoding="utf-8")))}
        self.assertEqual({}, offenders)

    def test_the_unquoted_colon_of_2026_12_05_is_refused(self):
        broken = 'on:\n  workflow_call:\n    inputs:\n      testing-ref:\n        description: SHA (must match the uses: pin)\njobs: {}\n'
        self.assertTrue(problems(broken)[0].startswith("not YAML"))


if __name__ == "__main__":
    unittest.main()
