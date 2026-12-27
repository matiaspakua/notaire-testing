/**
 * TS-0163 — agree, reopen, agree again (CU45, CU71, issue #2616).
 * An agreed budget offers no item change and says why, in Spanish and in English.
 * Set back to PENDIENTE, its items change; approved again, the new total is fixed.
 */
import { test, expect, type Page } from "@playwright/test";
import { authenticateAsAdmin } from "./setup/auth";
import {
  apiPost,
  createBudget,
  createBudgetItem,
  createPerson,
  updateBudgetStatus,
} from "./setup/api-helpers";

async function seedAgreedBudget(page: Page) {
  const person = await createPerson(page);
  expect(person.ok, person.error).toBe(true);
  const budget = await createBudget(page, person.data!.personId, undefined, {
    propertyAmount: 100,
    status: "PENDIENTE",
  });
  expect(budget.ok, budget.error).toBe(true);
  const item = await createBudgetItem(page, budget.data!.idBudget, { name: "Fee 2616", value: 100 });
  expect(item.ok, item.error).toBe(true);
  const agreed = await updateBudgetStatus(
    page,
    budget.data!.idBudget,
    person.data!.personId,
    "APROBADO",
    100,
  );
  expect(agreed.ok, agreed.error).toBe(true);
  return { personId: person.data!.personId, budgetId: budget.data!.idBudget, itemId: item.data!.idItem };
}

async function openBudgets(page: Page, locale: "es" | "en") {
  await authenticateAsAdmin(page);
  await page.context().addCookies([
    { name: "NEXT_LOCALE", value: locale, domain: "localhost", path: "/" },
  ]);
  await page.goto("/dashboard/budgets");
}

test.describe("TS-0163 agreed budget reopen (#2616, CU45, CU71)", () => {
  for (const locale of ["es", "en"] as const) {
    test(`an agreed budget offers no item change and says why (${locale})`, async ({ page }) => {
      const seeded = await seedAgreedBudget(page);
      await openBudgets(page, locale);
      await page.getByTestId(`btn-items-budget-${seeded.budgetId}`).click();
      const dialog = page.getByTestId("dialog-items-budget");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByTestId("agreed-budget-locked")).toBeVisible();
      await expect(dialog.getByTestId("btn-load-template")).toHaveCount(0);
      await expect(dialog.getByTestId("btn-add-from-catalog")).toHaveCount(0);
    });
  }

  test("reopening frees the items", async ({ page }) => {
    const seeded = await seedAgreedBudget(page);
    const reopened = await updateBudgetStatus(page, seeded.budgetId, seeded.personId, "PENDIENTE", 100);
    expect(reopened.ok, reopened.error).toBe(true);
    const added = await createBudgetItem(page, seeded.budgetId, { name: "Extra 2616", value: 50 });
    expect(added.ok, added.error).toBe(true);
  });

  test("the new total is fixed", async ({ page }) => {
    const seeded = await seedAgreedBudget(page);
    expect((await updateBudgetStatus(page, seeded.budgetId, seeded.personId, "PENDIENTE", 100)).ok).toBe(true);
    expect((await createBudgetItem(page, seeded.budgetId, { name: "Extra 2616", value: 50 })).ok).toBe(true);
    expect((await updateBudgetStatus(page, seeded.budgetId, seeded.personId, "APROBADO", 100)).ok).toBe(true);

    const refused = await apiPost(page, "/items", {
      name: "After agree",
      value: 10,
      percentage: 0,
      budgetId: seeded.budgetId,
    });
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.data ?? {})).toMatch(/rule|AGREED_BUDGET_FIXED|message/);
  });
});
