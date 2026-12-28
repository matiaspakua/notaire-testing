#!/usr/bin/env python3
"""
Static Gate 2 checks for #1066 / CU76, moved from the frontend Vitest suite with the
Playwright suite (#1192): reliability rules asserted on the E2E sources and config so
false-green skips and sleep/retry budgets fail CI.

Plain stdlib unittest. Run with: python3 testing/tests/test_e2e_reliability.py
"""
import os
import re
import unittest
from pathlib import Path

E2E_ROOT = Path(__file__).resolve().parents[1] / "e2e"
TESTS_DIR = E2E_ROOT / "tests"
TESTING_ROOT = Path(__file__).resolve().parents[1]


def adopter_app_root():
    """The Notaire checkout this suite is proving, when it is on disk."""
    candidates = []
    env = os.environ.get("NOTAIRE_APP_ROOT")
    if env:
        candidates.append(Path(env))
    candidates.append(TESTING_ROOT.parent / "notaire")
    candidates.append(TESTING_ROOT.parent)
    marker = Path("backend-api") / "src" / "main" / "java" / "com" / "licensis" / "notaire"
    for root in candidates:
        if (root / marker).is_dir():
            return root
    return None

HOTSPOT_SPECS = (
    "TS-0040-l10n-language-switching-qa.spec.ts",
    "TS-0043-icons-ux-qa.spec.ts",
    "TS-0021-workflow-editor-admin.spec.ts",
    "TS-0022-workflow-assignment-admin.spec.ts",
)
DEMO_SPECS = (
    "TS-0071-first-case-tutorial-onboarding.spec.ts",
    "TS-0090-demo-two-full-cases.spec.ts",
)
FEATURE_GAP_SKIPS = {
    "TS-0014-payments-workflow.spec.ts": 1,
    "TS-0016-users-notaries-workflow.spec.ts": 2,
    "TS-0017-substitutions-workflow.spec.ts": 0,
    "TS-0020-reports-admin-workflow.spec.ts": 0,
}
FEATURE_GAP_TOTAL = 3
MAX_DEFAULT_TIMEOUT_MS = 120_000

SKIP_BLOCK = re.compile(r"test\.skip\s*\(\s*[\"'`][\s\S]*?[\"'`]\s*,")
BARE_SKIP = re.compile(r"test\.skip\s*\(\s*\)")


def read_spec(name):
    return (TESTS_DIR / name).read_text(encoding="utf-8")


def read_config():
    return (E2E_ROOT / "playwright.config.ts").read_text(encoding="utf-8")


class RetryAndArtifactsTest(unittest.TestCase):
    def test_ci_retries_are_at_most_one(self):
        config = read_config()
        self.assertRegex(config, r"retries:\s*process\.env\.CI\s*\?\s*1\s*:\s*0")
        self.assertNotRegex(config, r"retries:\s*process\.env\.CI\s*\?\s*[2-9]")

    def test_flake_triage_artifacts_are_retained(self):
        config = read_config()
        self.assertRegex(config, r"""trace:\s*["']on-first-retry["']""")
        self.assertRegex(config, r"""screenshot:\s*["']only-on-failure["']""")
        self.assertRegex(config, r"""video:\s*["']retain-on-failure["']""")

    def test_default_timeout_stays_below_the_hang_mask(self):
        match = re.search(r"^\s*timeout:\s*(\d+)", read_config(), re.MULTILINE)
        self.assertIsNotNone(match)
        self.assertLessEqual(int(match.group(1)), MAX_DEFAULT_TIMEOUT_MS)


class SleepAndSkipRulesTest(unittest.TestCase):
    def test_hotspot_specs_do_not_use_wait_for_timeout(self):
        for name in HOTSPOT_SPECS:
            with self.subTest(spec=name):
                self.assertNotRegex(read_spec(name), r"waitForTimeout\s*\(")

    def test_demo_pauses_are_gated_behind_headed_or_slow_mo(self):
        for name in DEMO_SPECS:
            source = read_spec(name)
            if "waitForTimeout" not in source:
                continue
            with self.subTest(spec=name):
                self.assertRegex(source, r"HEADED|SLOW_MO")

    def test_workflow_admin_specs_arrange_data_and_do_not_skip(self):
        editor = read_spec("TS-0021-workflow-editor-admin.spec.ts")
        assignment = read_spec("TS-0022-workflow-assignment-admin.spec.ts")
        self.assertRegex(editor, r"createWorkflowDefinition")
        self.assertNotRegex(editor, BARE_SKIP)
        self.assertRegex(assignment, r"createProcedureType")
        self.assertNotRegex(assignment, BARE_SKIP)

    def test_editor_validation_assert_avoids_the_toast_union(self):
        editor = read_spec("TS-0021-workflow-editor-admin.spec.ts")
        self.assertRegex(editor, r"""getByTestId\(\s*["']validation-errors["']\s*\)""")
        self.assertNotRegex(editor, r"""locator\(\s*["']\[data-sonner-toast\]["']\s*\)\s*\.or\(""")
        self.assertNotRegex(editor, r"""\.or\(\s*page\.getByTestId\(\s*["']validation-errors["']""")


class FeatureGapSkipInventoryTest(unittest.TestCase):
    def test_skip_counts_match_the_documented_inventory(self):
        for name, expected in FEATURE_GAP_SKIPS.items():
            with self.subTest(spec=name):
                self.assertEqual(expected, len(SKIP_BLOCK.findall(read_spec(name))))

    def test_total_feature_gap_skips_matches_inventory(self):
        total = sum(len(SKIP_BLOCK.findall(read_spec(name))) for name in FEATURE_GAP_SKIPS)
        self.assertEqual(FEATURE_GAP_TOTAL, total)

    def test_every_skip_cites_an_issue(self):
        for name in FEATURE_GAP_SKIPS:
            for block in SKIP_BLOCK.findall(read_spec(name)):
                with self.subTest(spec=name):
                    self.assertRegex(block, r"#\d+")

    def test_cu21_skip_does_not_reappear_in_ts_0016(self):
        source = read_spec("TS-0016-users-notaries-workflow.spec.ts")
        self.assertNotRegex(source, r"""test\.skip\s*\(\s*["'`][^"'`]*CU21[^"'`]*["'`]""")


class ApiPayloadFieldsTest(unittest.TestCase):
    def test_no_e2e_source_sends_the_stale_notary_field(self):
        offenders = [str(path.relative_to(E2E_ROOT)) for path in TESTS_DIR.rglob("*.ts")
                     if "fkIdNotaryPerson" in path.read_text(encoding="utf-8")]
        self.assertEqual([], offenders, "the gestiones API reads notaryPersonId, not fkIdNotaryPerson")

    def test_management_helper_sends_the_notary_field_the_api_reads(self):
        helpers = (TESTS_DIR / "setup" / "api-helpers.ts").read_text(encoding="utf-8")
        body = helpers[helpers.index("export async function createManagementWithoutProcedure"):]
        self.assertIn("notaryPersonId", body[: body.index("\n}\n")])


class InventorySanityTest(unittest.TestCase):
    def test_hotspot_files_exist(self):
        missing = [name for name in HOTSPOT_SPECS if not (TESTS_DIR / name).is_file()]
        self.assertEqual([], missing)


class PaidNeverAboveAgreedTotalTest(unittest.TestCase):
    """Issue #2616. verify.sh does not run Playwright, so Red is visible here.

    TS-0162 and TS-0163 are the browser proofs. These checks fail today because
    a payment edit ignores the balance, the 409 is empty, and an agreed budget
    still has no lock on the page. They pass once Green writes those rules.
    """

    def test_the_two_browser_specs_exist_and_do_not_skip(self):
        for name in (
            "TS-0162-payment-edit-above-balance.spec.ts",
            "TS-0163-agreed-budget-reopen.spec.ts",
        ):
            with self.subTest(spec=name):
                source = read_spec(name)
                self.assertNotRegex(source, BARE_SKIP)
                self.assertNotRegex(source, SKIP_BLOCK)

    def test_editing_a_payment_checks_the_budget_balance(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        edit = (
            app
            / "backend-api/src/main/java/com/licensis/notaire/application/usecase/payment/EditPaymentService.java"
        ).read_text(encoding="utf-8")
        self.assertRegex(
            edit,
            r"(?i)budget|balance|lock",
            "editing a payment does not check the budget balance (#2616)",
        )

    def test_a_payment_above_the_balance_answers_a_body_with_the_rule(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        controller = (
            app
            / "backend-api/src/main/java/com/licensis/notaire/adapter/in/web/payment/PaymentController.java"
        ).read_text(encoding="utf-8")
        self.assertNotIn(
            "ResponseEntity.status(HttpStatus.CONFLICT).build()",
            controller,
            "a payment above the balance still answers an empty 409 (#2616)",
        )
        rules = app / "backend-api/src/main/java/com/licensis/notaire/domain/payment/BudgetMoneyRules.java"
        self.assertTrue(rules.is_file(), "BudgetMoneyRules is missing (#2616)")

    def test_an_agreed_budget_is_named_and_locked_on_the_page(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        status = (app / "frontend/src/lib/budget-status.ts").read_text(encoding="utf-8")
        self.assertRegex(
            status,
            r"export (function|const) isAgreedBudgetStatus",
            "isAgreedBudgetStatus is not exported (#2616)",
        )
        page = (app / "frontend/src/app/dashboard/budgets/page.tsx").read_text(encoding="utf-8")
        self.assertIn(
            "agreed-budget-locked",
            page,
            "an agreed budget still offers item changes and shows no reason (#2616)",
        )
        for locale in ("es", "en"):
            messages = (app / f"frontend/messages/{locale}.json").read_text(encoding="utf-8")
            with self.subTest(locale=locale):
                self.assertIn("paymentAboveBalance", messages)
                self.assertIn("agreedLocked", messages)


class DeedAndFolioNumbersStayUniqueTest(unittest.TestCase):
    """Issue #2614. verify.sh does not run Playwright or database/run.sh, so Red is visible here.

    TS-0164, TS-0165 and 90_protocol_numbers.sql are the browser and database proofs.
    Steps 1 to 13 already hold. Step 14 still fails here: a refusal can name 0,
    translate still looks a folio up by id, and TS-0164 has no API test of the
    deed save paths. They pass once Green writes those corrections.
    """

    def test_the_browser_specs_and_the_sql_check_exist_and_do_not_skip(self):
        for name in (
            "TS-0164-deed-number-or-folio-taken.spec.ts",
            "TS-0165-folio-and-auxiliary-refusals.spec.ts",
        ):
            with self.subTest(spec=name):
                source = read_spec(name)
                self.assertNotRegex(source, BARE_SKIP)
                self.assertNotRegex(source, SKIP_BLOCK)
        check = TESTING_ROOT / "database" / "checks" / "90_protocol_numbers.sql"
        self.assertTrue(check.is_file(), "90_protocol_numbers.sql is missing (#2614)")

    def test_folio_helpers_do_not_pick_a_random_number(self):
        helpers = (TESTS_DIR / "setup" / "api-helpers.ts").read_text(encoding="utf-8")
        create = helpers[helpers.index("export async function createFolio"):]
        self.assertNotIn(
            "Math.random()",
            create[: create.index("\n}\n")],
            "createFolio still picks a random folio number (#2614)",
        )
        seed = (TESTS_DIR / "setup" / "global-setup.ts").read_text(encoding="utf-8")
        self.assertNotIn(
            "Math.random()",
            seed,
            "the seed still picks a random folio number (#2614)",
        )

    def test_the_rollback_script_r56_is_a_known_ignored_file(self):
        run_sh = (TESTING_ROOT / "database" / "run.sh").read_text(encoding="utf-8")
        self.assertIn(
            "R56__protocol_number_rules.sql",
            run_sh,
            "run.sh does not list R56 among the known rollback scripts (#2614)",
        )

    def test_a_linked_folio_is_in_use_whatever_its_status(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        folio = (
            app / "backend-api/src/main/java/com/licensis/notaire/domain/folio/Folio.java"
        ).read_text(encoding="utf-8")
        method = folio[folio.index("public boolean isInUse()"):]
        self.assertRegex(
            method[: method.index("\n    }")],
            r"deedId",
            "a linked folio is free unless its status is Utilizado (#2614)",
        )

    def test_linking_a_folio_goes_through_the_protocol_number_guard(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        adapter = (
            app
            / "backend-api/src/main/java/com/licensis/notaire/adapter/out/persistence/deed/DeedOpsAdapter.java"
        ).read_text(encoding="utf-8")
        self.assertIn(
            "ProtocolNumberGuard",
            adapter,
            "creating a deed still overwrites a taken folio and ignores a missing one (#2614)",
        )

    def test_the_pages_name_the_taken_number_or_folio(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        mutation = (app / "frontend/src/lib/mutation-error.ts").read_text(encoding="utf-8")
        deeds = (app / "frontend/src/app/dashboard/deeds/page.tsx").read_text(encoding="utf-8")
        folios = (
            app / "frontend/src/app/dashboard/administration/folios/page.tsx"
        ).read_text(encoding="utf-8")
        named = mutation + deeds + folios
        self.assertRegex(
            named,
            r"DEED_NUMBER_TAKEN|FOLIO_NUMBER_TAKEN|deedNumberTaken|folioNumberTaken",
            "the pages still have no rule for a taken deed or folio number (#2614)",
        )
        for locale in ("es", "en"):
            messages = (app / f"frontend/messages/{locale}.json").read_text(encoding="utf-8")
            with self.subTest(locale=locale):
                self.assertIn("deedNumberTaken", messages)
                self.assertIn("folioNumberTaken", messages)

    def test_the_auxiliary_dialog_lets_another_folio_be_chosen(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        page = (
            app / "frontend/src/app/dashboard/protocol/auxiliary/page.tsx"
        ).read_text(encoding="utf-8")
        self.assertIn(
            "select-folio-auxiliary",
            page,
            "the auxiliary dialog cannot choose another folio after a refusal (#2614)",
        )

    def test_the_database_migration_refuses_duplicate_protocol_numbers(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        migration = (
            app / "backend-api/src/main/resources/db/migration/V56__protocol_number_rules.sql"
        )
        self.assertTrue(migration.is_file(), "V56 protocol number rules are missing (#2614)")
        sql = migration.read_text(encoding="utf-8")
        self.assertIn("uq_folios_protocol_number", sql)
        self.assertIn("ex_folios_protocol_deed_number", sql)

    def test_ts_0164_covers_the_deed_save_paths_on_the_full_system(self):
        source = read_spec("TS-0164-deed-number-or-folio-taken.spec.ts")
        self.assertIn("Promise.all", source, "TS-0164 has no concurrent deed saves (#2614)")
        self.assertIn("/folio-types/", source, "TS-0164 does not change a folio type over HTTP (#2614)")
        self.assertIn("dateDeedrecording", source)
        self.assertRegex(
            source,
            r"missing-folio|does not exist|1_999_999_999",
            "TS-0164 does not refuse a deed whose folio does not exist (#2614)",
        )

    def test_ts_0164_races_the_next_deed_number_on_an_empty_notary(self):
        source = read_spec("TS-0164-deed-number-or-folio-taken.spec.ts")
        second = source[source.index("the deed save paths refuse a taken number or folio"):]
        race = second[second.index("Promise.all"): second.index("/deeds/search")]
        self.assertIn(
            "number: 1,",
            race,
            "the full-system race asks for a skipped number, so the gap rule answers 400 (#2614)",
        )
        self.assertNotIn(
            "number: 7,",
            race,
            "the full-system race still asks for deed 7 on an empty notary (#2614)",
        )
        self.assertIn("/deeds/search?number=1", second)
        after_race = second[second.index("/deeds/search?number=1"):]
        self.assertIn("number: 2,", after_race)
        self.assertIn("number: 3,", after_race)
        self.assertIn("number: 4,", after_race)
        self.assertIn("number: 5,", after_race)

    def test_a_refusal_never_names_number_zero(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        handler = (
            app / "backend-api/src/main/java/com/licensis/notaire/config/GlobalExceptionHandler.java"
        ).read_text(encoding="utf-8")
        self.assertNotRegex(
            handler,
            r"getNumber\(\) == null \? 0",
            "a refusal still writes 0 for an unknown number (#2614)",
        )
        self.assertNotRegex(
            handler,
            r"getNotaryId\(\) == null \? 0",
            "a refusal still writes 0 for an unknown notary (#2614)",
        )
        self.assertNotRegex(
            handler,
            r"getYear\(\) == null \? 0",
            "a refusal still writes 0 for an unknown year (#2614)",
        )

    def test_translate_uses_the_folio_being_written(self):
        app = adopter_app_root()
        if app is None:
            self.skipTest("Notaire checkout is not beside this suite")
        adapter = (
            app
            / "backend-api/src/main/java/com/licensis/notaire/adapter/out/persistence/folio/FolioCatalogPersistenceAdapter.java"
        ).read_text(encoding="utf-8")
        self.assertNotIn(
            "translate(DataIntegrityViolationException ex, Integer folioId)",
            adapter,
            "translate still looks a folio up by id, so a new folio is named 0 (#2614)",
        )
        translation = (
            app
            / "backend-api/src/test/java/com/licensis/notaire/unit/folio/ProtocolNumberTranslationTest.java"
        )
        self.assertTrue(translation.is_file(), "ProtocolNumberTranslationTest is missing (#2614)")


if __name__ == "__main__":
    unittest.main()
