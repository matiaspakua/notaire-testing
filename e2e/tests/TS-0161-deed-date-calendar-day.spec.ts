/**
 * TS-0161 — the date typed on a deed is the date stored (CU05, issue #2617).
 * With the server in Buenos Aires time the API must give 2026-06-16, and three
 * saves that do not touch the date must leave that day in place, in a browser
 * in Buenos Aires, Madrid or UTC.
 */
import { test, expect, type Page } from "@playwright/test";
import { establishAdminBrowserSession } from "./setup/auth";
import { apiGet, createFolio, uniqueId } from "./setup/api-helpers";

const TYPED_DAY = "2026-06-16";

async function seedFolio(page: Page): Promise<void> {
  const result = await createFolio(page, 1, { status: "Nuevo" });
  expect(result.ok, result.error ?? "createFolio failed").toBe(true);
}

async function createDeedOnPage(page: Page, number: string): Promise<void> {
  await page.goto("/dashboard/deeds");
  await page.waitForLoadState("domcontentloaded");
  await page.getByRole("button", { name: /nueva escritura/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/número/i).fill(number);
  await dialog.getByLabel(/fecha/i).fill(TYPED_DAY);
  const folioPicker = dialog.getByTestId("select-folio-deed");
  await folioPicker.click();
  const folioOption = page.getByRole("listbox").getByRole("option").first();
  await folioOption.waitFor({ state: "attached", timeout: 5000 });
  await folioOption.evaluate((el: HTMLElement) => el.click());
  await dialog.getByLabel(/observaciones/i).fill("Non-sequential numbering: isolated E2E data seed (CU86)");
  await dialog.getByRole("button", { name: /confirmar|guardar|crear/i }).click();
  await expect(dialog).not.toBeVisible({ timeout: 8000 });
}

async function deedIdByNumber(page: Page, number: string): Promise<number> {
  const found = await apiGet<Array<{ idDeed: number; number: number; dateDeedrecording?: string }>>(
    page,
    `/deeds/search?number=${encodeURIComponent(number)}`,
  );
  expect(found.ok, found.error ?? "deed search failed").toBe(true);
  const row = found.data?.find((deed) => String(deed.number) === number);
  expect(row?.idDeed, `deed ${number} was not found`).toBeTruthy();
  return row!.idDeed;
}

async function apiDay(page: Page, id: number): Promise<string> {
  const got = await apiGet<{ dateDeedrecording?: string }>(page, `/deeds/${id}`);
  expect(got.ok, got.error ?? "deed read failed").toBe(true);
  return (got.data?.dateDeedrecording ?? "").slice(0, 10);
}

test.describe("TS-0161 deed date calendar day (#2617)", () => {
  test("the typed day is the stored day", async ({ page }) => {
    await establishAdminBrowserSession(page);
    await seedFolio(page);
    const number = String(uniqueId());
    await createDeedOnPage(page, number);

    const id = await deedIdByNumber(page, number);
    expect(await apiDay(page, id), "API dateDeedrecording").toBe(TYPED_DAY);

    await page.goto("/dashboard/deeds");
    const row = page.getByRole("row", { name: new RegExp(number) });
    await expect(row).toBeVisible({ timeout: 10000 });
    await expect(row).toContainText("16/6/2026");
  });
});

for (const timezoneId of ["America/Argentina/Buenos_Aires", "Europe/Madrid", "UTC"]) {
  test.describe(`TS-0161 three saves keep the day in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test("three saves keep the day", async ({ page }) => {
      await establishAdminBrowserSession(page);
      await seedFolio(page);
      const number = String(uniqueId());
      await createDeedOnPage(page, number);
      const id = await deedIdByNumber(page, number);

      for (let i = 0; i < 3; i++) {
        await page.goto("/dashboard/deeds");
        const row = page.getByRole("row", { name: new RegExp(number) });
        await expect(row).toBeVisible({ timeout: 10000 });
        await row.getByRole("button", { name: /editar/i }).click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect(dialog.getByLabel(/fecha/i)).toHaveValue(TYPED_DAY);
        await dialog.getByRole("button", { name: /confirmar|guardar|actualizar/i }).click();
        await expect(dialog).not.toBeVisible({ timeout: 8000 });
        expect(await apiDay(page, id), `API day after save ${i + 1}`).toBe(TYPED_DAY);
      }

      await page.goto("/dashboard/deeds");
      await expect(page.getByRole("row", { name: new RegExp(number) })).toContainText("16/6/2026");
    });
  });
}
