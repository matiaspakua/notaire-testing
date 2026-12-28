/**
 * TS-0164 — a taken deed number or folio on the deeds page (CU86, CU87, #2614).
 * The page shows the reason, keeps the typed data, and the corrected deed is saved.
 */
import { test, expect } from "@playwright/test";
import {
  apiPost,
  createFolio,
  createFolioType,
  createPerson,
  uniqueId,
} from "./setup/api-helpers";
import { authenticateAsAdmin } from "./setup/auth";

test.describe("TS-0164 deed number or folio taken", () => {
  test(
    "a taken number and then a taken folio are refused, the typed data stays, and the corrected deed is saved",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts164-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: suffix % 10_000,
      });
      expect(notary.ok, notary.error ?? JSON.stringify(notary.data)).toBeTruthy();
      const folioType = await createFolioType(page, {
        name: `Main protocol ${suffix}`,
        isAuxiliary: false,
      });
      expect(folioType.ok, folioType.error ?? JSON.stringify(folioType.data)).toBeTruthy();
      const personId = notary.data!.personId;
      const typeId = folioType.data!.idFolioType;

      const firstFolio = await createFolio(page, personId, {
        number: suffix % 10_000,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(firstFolio.ok, firstFolio.error ?? JSON.stringify(firstFolio.data)).toBeTruthy();
      const secondFolio = await createFolio(page, personId, {
        number: (suffix % 10_000) + 1,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(secondFolio.ok, secondFolio.error ?? JSON.stringify(secondFolio.data)).toBeTruthy();

      const firstDeed = await apiPost(page, "/deeds", {
        number: 1,
        dateDeedrecording: "2026-06-01",
        body: `TS-0164 first ${suffix}`,
        status: "Sin Firmar",
        idFolio: firstFolio.data!.idFolio,
      });
      expect(firstDeed.status, JSON.stringify(firstDeed.data)).toBe(201);

      await page.goto("/dashboard/deeds");
      await page.getByTestId("btn-new-deed").click();
      const dialog = page.getByRole("dialog");
      await dialog.locator('input[type="number"]').fill("1");
      await dialog.locator('input[type="date"]').fill("2026-06-02");
      await dialog.getByTestId("input-notes-deed").fill(`typed ${suffix}`);
      await dialog.getByTestId("select-folio-deed").click();
      await page.getByRole("option", { name: new RegExp(`Folio #${secondFolio.data!.idFolio} —`) }).click();
      await dialog.getByRole("button", { name: /crear|create/i }).click();

      const refusal = page.locator("[data-sonner-toast]").filter({ hasText: /número|number|folio/i });
      await expect(refusal).toBeVisible({ timeout: 10000 });
      await expect(dialog.getByTestId("input-notes-deed")).toHaveValue(`typed ${suffix}`);
      await expect(dialog.locator('input[type="number"]')).toHaveValue("1");

      await dialog.locator('input[type="number"]').fill("2");
      await dialog.getByRole("button", { name: /crear|create/i }).click();
      await expect(page.locator("[data-sonner-toast]").filter({ hasText: /cread|created|guardad/i })).toBeVisible({
        timeout: 10000,
      });

      await page.getByTestId("btn-new-deed").click();
      const again = page.getByRole("dialog");
      await again.locator('input[type="number"]').fill("3");
      await again.locator('input[type="date"]').fill("2026-06-03");
      await again.getByTestId("select-folio-deed").click();
      const takenOption = page.getByRole("option", { name: new RegExp(`Folio #${firstFolio.data!.idFolio} —`) });
      if (await takenOption.count()) {
        await takenOption.click();
        await again.getByRole("button", { name: /crear|create/i }).click();
        await expect(page.locator("[data-sonner-toast]").filter({ hasText: /número|number|folio/i })).toBeVisible({
          timeout: 10000,
        });
        await expect(again.locator('input[type="number"]')).toHaveValue("3");
      } else {
        const refused = await apiPost(page, "/deeds", {
          number: 3,
          dateDeedrecording: "2026-06-03",
          body: `TS-0164 taken folio ${suffix}`,
          status: "Sin Firmar",
          idFolio: firstFolio.data!.idFolio,
        });
        expect(refused.status).toBe(409);
      }
    },
  );
});
