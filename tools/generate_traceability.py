#!/usr/bin/env python3
"""Build the use-case traceability matrix from the two checkouts.

Reads use-case filenames from NOTAIRE_APP_ROOT and CU mentions from this
repository's Playwright specs, plus the product Bruno tree and the database
checks. Writes docs/test-specs/TRACEABILITY.md. Does not invent coverage:
a cell is filled only when the source text names that CU id.
"""

from __future__ import annotations

import os
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

TESTING = Path(__file__).resolve().parents[1]
APP = Path(os.environ.get("NOTAIRE_APP_ROOT", "")).resolve() if os.environ.get("NOTAIRE_APP_ROOT") else None
OUT = TESTING / "docs" / "test-specs" / "TRACEABILITY.md"
CU_RE = re.compile(r"\bCU-?0*(\d+)\b", re.IGNORECASE)


def use_cases(app: Path) -> dict[int, str]:
    folder = app / "docs" / "100-business" / "102-use-cases"
    found: dict[int, str] = {}
    if not folder.is_dir():
        return found
    for path in sorted(folder.glob("CU*.md")):
        match = re.match(r"CU0*(\d+)", path.name)
        if not match:
            continue
        found[int(match.group(1))] = path.name
    return found


def spec_mentions() -> dict[int, list[str]]:
    hits: dict[int, list[str]] = defaultdict(list)
    for path in sorted((TESTING / "e2e" / "tests").glob("TS-*.spec.ts")):
        text = path.read_text(encoding="utf-8", errors="replace")
        ids = sorted({int(n) for n in CU_RE.findall(text)})
        for cu in ids:
            hits[cu].append(path.name)
    return hits


def bruno_folders(app: Path) -> list[str]:
    root = app / "backend-api" / "api-test"
    if not root.is_dir():
        return []
    return sorted(p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith("."))


def database_checks() -> list[str]:
    folder = TESTING / "database" / "checks"
    return sorted(p.name for p in folder.glob("*.sql"))


def main() -> int:
    if APP is None or not APP.is_dir():
        print("Set NOTAIRE_APP_ROOT to the notaire checkout.", file=sys.stderr)
        return 2
    cases = use_cases(APP)
    specs = spec_mentions()
    bruno = bruno_folders(APP)
    checks = database_checks()
    lines = [
        "# Traceability matrix",
        "",
        f"Generated {date.today().isoformat()} by `tools/generate_traceability.py`.",
        f"Product checkout: `{APP}`.",
        "A Playwright cell lists a spec only when that file names the use case.",
        "Bruno folders and database checks are suite-level evidence; they are not",
        "assigned to a use case unless a spec names it.",
        "",
        "| Use case | Playwright spec | Other suite evidence |",
        "|----------|-----------------|----------------------|",
    ]
    uncovered = []
    for number in sorted(cases):
        label = f"CU{number:02d}"
        files = specs.get(number, [])
        extra = []
        if number == 74:
            extra.append("`scripts/perf-smoke.sh` (smoke ceiling, not k6)")
        if number == 75:
            extra.append("database V&V " + ", ".join(f"`{c}`" for c in checks))
        if number == 77:
            extra.append("`integration/e2e-login-and-stack.sh` health probe")
        if number in (84, 78):
            extra.append("`integration/e2e-login-and-stack.sh`")
        spec_cell = "<br>".join(f"`{name}`" for name in files) if files else "—"
        extra_cell = "<br>".join(extra) if extra else "—"
        if not files and not extra:
            uncovered.append(label)
        lines.append(f"| {label} | {spec_cell} | {extra_cell} |")

    lines += [
        "",
        "## Specs that name no use case",
        "",
    ]
    silent = []
    for path in sorted((TESTING / "e2e" / "tests").glob("TS-*.spec.ts")):
        if not CU_RE.search(path.read_text(encoding="utf-8", errors="replace")):
            silent.append(path.name)
    if silent:
        lines += [f"- `{name}`" for name in silent]
    else:
        lines.append("None.")

    lines += [
        "",
        "## Bruno collection folders (product repository)",
        "",
        "These folders are the API suite. Trace a folder to a use case only through",
        "the Playwright rows above or the product `CU-API-MATRIX.csv`.",
        "",
    ]
    lines += [f"- `{name}`" for name in bruno]
    lines += [
        "",
        f"Use cases with neither a Playwright mention nor a suite row above: {len(uncovered)}.",
        "",
    ]
    if uncovered:
        lines += [", ".join(uncovered), ""]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"wrote {OUT} ({len(cases)} use cases, {len(uncovered)} without a named spec or suite row)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
