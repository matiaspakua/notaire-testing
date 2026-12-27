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


def e2e_workflow() -> dict:
    return yaml.safe_load((WORKFLOWS / "e2e.yml").read_text(encoding="utf-8"))


class E2eRunsInBothOfficeZones(unittest.TestCase):
    """Issue #2617: every Playwright shard runs in UTC and in Buenos Aires time."""

    def setUp(self):
        self.workflow = e2e_workflow()
        self.job = self.workflow["jobs"]["e2e-tests"]

    def test_e2e_tests_has_both_zones_and_three_shards(self):
        matrix = self.job["strategy"]["matrix"]
        self.assertEqual([1, 2, 3], matrix["shard"])
        zones = matrix.get("timezone") or matrix.get("zone") or matrix.get("tz")
        self.assertIsNotNone(zones, "e2e-tests matrix has no time zone")
        text = " ".join(str(zone) for zone in zones)
        self.assertIn("UTC", text)
        self.assertIn("America/Argentina/Buenos_Aires", text)

    def test_the_zone_reaches_backend_frontend_and_playwright(self):
        blob = yaml.safe_dump(self.job)
        self.assertIn("TZ", blob)
        self.assertIn("E2E_TIMEZONE", blob)
        self.assertRegex(blob, r"America/Argentina/Buenos_Aires|matrix\.(timezone|zone|tz)")

    def test_blob_file_names_differ_per_zone_and_shard(self):
        run = next(step for step in self.job["steps"] if step.get("name") == "Run Playwright E2E tests")
        blob_name = str((run.get("env") or {}).get("PLAYWRIGHT_BLOB_OUTPUT_NAME") or "")
        self.assertTrue(blob_name, "Playwright blob zip has no zone and shard file name")
        self.assertRegex(blob_name, r"matrix\.(timezone|zone|tz)")
        self.assertIn("matrix.shard", blob_name)
        resolved_ba = blob_name.replace(
            "${{ matrix.timezone == 'America/Argentina/Buenos_Aires' && 'Buenos_Aires' || matrix.timezone }}",
            "Buenos_Aires",
        ).replace("${{ matrix.shard }}", "1")
        resolved_utc = blob_name.replace(
            "${{ matrix.timezone == 'America/Argentina/Buenos_Aires' && 'Buenos_Aires' || matrix.timezone }}",
            "UTC",
        ).replace("${{ matrix.timezone }}", "UTC").replace("${{ matrix.shard }}", "1")
        self.assertNotEqual(resolved_ba, resolved_utc)
        self.assertNotIn("/", resolved_ba)
        self.assertNotIn("/", resolved_utc)

    def test_artifact_names_differ_per_zone_and_shard(self):
        names = []
        for step in self.job["steps"]:
            artifact = (step.get("with") or {}).get("name")
            if artifact and "playwright" in str(artifact):
                names.append(str(artifact))
        self.assertTrue(names, "no Playwright artifact names")
        for name in names:
            self.assertRegex(
                name,
                r"matrix\.(timezone|zone|tz)",
                f"artifact {name} does not carry the zone",
            )
            self.assertIn("matrix.shard", name)
            resolved = name.replace(
                "${{ matrix.timezone == 'America/Argentina/Buenos_Aires' && 'Buenos_Aires' || matrix.timezone }}",
                "Buenos_Aires",
            ).replace("${{ matrix.timezone }}", "America/Argentina/Buenos_Aires").replace(
                "${{ matrix.shard }}", "1"
            )
            self.assertNotIn(
                "/",
                resolved,
                f"artifact {name} resolves to {resolved}, and GitHub refuses a slash",
            )

    def test_no_e2e_leg_may_fail_silently(self):
        self.assertNotEqual(True, self.job.get("continue-on-error"))
        for step in self.job["steps"]:
            if step.get("name") == "Run Playwright E2E tests":
                self.assertNotEqual(True, step.get("continue-on-error"))

    def test_the_merge_job_still_needs_e2e_tests_to_succeed(self):
        merge = self.workflow["jobs"]["e2e-merge-reports"]
        needs = merge.get("needs")
        if isinstance(needs, str):
            needs = [needs]
        self.assertIn("e2e-tests", needs)
        suite = self.workflow["jobs"]["suite-playwright-e2e"]
        self.assertEqual("Playwright E2E", suite.get("name"))
        merge_needs = suite.get("needs")
        if isinstance(merge_needs, str):
            merge_needs = [merge_needs]
        self.assertIn("e2e-merge-reports", merge_needs)


if __name__ == "__main__":
    unittest.main()
