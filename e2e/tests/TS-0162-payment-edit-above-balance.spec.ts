/**
 * TS-0162 — a refused payment edit (CU15, issue #2616).
 * A budget of 100 paid with 100; editing the payment to 999 shows the reason
 * and the stored payment stays 100.
 */
import { test, expect } from "@playwright/test";
import { GherkinSteps } from "./gherkin-helpers";
import { apiGet, apiPut, createBudget, createPayment, createPerson } from "./setup/api-helpers";

test.describe("TS-0162 refused payment edit (#2616, CU15)", () => {
  test("editing a settled payment to 999 shows the reason and leaves the payment at 100", async ({
    page,
  }) => {
    const steps = new GherkinSteps(page);
    await steps.givenUserIsLoggedIn();

    const person = await createPerson(page);
    expect(person.ok, person.error).toBe(true);
    const budget = await createBudget(page, person.data!.personId, undefined, { propertyAmount: 100 });
    expect(budget.ok, budget.error).toBe(true);
    const payment = await createPayment(page, budget.data!.idBudget, { amount: 100 });
    expect(payment.ok, payment.error).toBe(true);

    await steps.givenUserIsOnPage("/dashboard/payments");
    const paymentId = String(payment.data!.idPayment);
    const row = page.getByRole("row").filter({
      has: page.getByRole("cell", { name: paymentId, exact: true }),
    });
    await expect(row).toBeVisible({ timeout: 10000 });
    await row.getByRole("button", { name: /editar|edit/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByTestId("input-amount-payment").fill("999");
    await dialog.getByRole("button", { name: /actualizar|update|guardar|save/i }).click();

    await expect(page.locator("[data-sonner-toast]")).toBeVisible({ timeout: 10000 });
    const stored = await apiGet<{ amount: number }>(page, `/payments/${payment.data!.idPayment}`);
    expect(stored.ok, stored.error).toBe(true);
    expect(Number(stored.data!.amount)).toBe(100);

    const refused = await apiPut(page, `/payments/${payment.data!.idPayment}`, { amount: 999 });
    expect(refused.status).toBe(409);
  });
});
