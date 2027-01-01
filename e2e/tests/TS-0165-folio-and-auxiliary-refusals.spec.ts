/**
 * TS-0165 — folio and auxiliary refusals (CU28, CU81, #2614).
 * A repeated folio number is refused and corrected. An auxiliary start on a folio
 * taken meanwhile keeps the text and starts on another folio. A linked folio
 * offers no delete. Fifty helper calls for one notary and year all answer 201.
 */
import { test, expect } from "@playwright/test";
import {
  apiDelete,
  apiPost,
  createFolio,
  createFolioType,
  createPerson,
  uniqueId,
} from "./setup/api-helpers";
import { authenticateAsAdmin } from "./setup/auth";

test.describe("TS-0165 folio and auxiliary refusals", () => {
  test(
    "a repeated folio number is refused, the typed data stays, and the corrected folio is saved",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts165f-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: suffix % 10_000,
      });
      expect(notary.ok, notary.error).toBeTruthy();
      const folioType = await createFolioType(page, { name: `Folios ${suffix}`, isAuxiliary: false });
      expect(folioType.ok, folioType.error).toBeTruthy();
      const personId = notary.data!.personId;
      const typeId = folioType.data!.idFolioType;
      const number = suffix % 10_000;
      // The form starts on the browser's current year, and a number repeats only within one year.
      const year = await page.evaluate(() => new Date().getFullYear());

      const first = await createFolio(page, personId, {
        number,
        year,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(first.ok, first.error).toBeTruthy();

      await page.goto("/dashboard/administration/folios");
      await page.getByTestId("btn-new-folio").click();
      const dialog = page.getByRole("dialog");
      await dialog.getByTestId("input-folio-number").fill(String(number));
      await dialog.getByTestId("select-folio-type").click();
      await page.getByRole("option", { name: new RegExp(`Folios ${suffix}`) }).click();
      await dialog.getByTestId("select-notary-folio").click();
      await page.getByRole("option", { name: new RegExp(`Ts165f-${suffix}`) }).click();
      await dialog.getByRole("button", { name: /guardar|save|crear|create/i }).click();

      await expect(page.locator("[data-sonner-toast]")).toBeVisible({ timeout: 10000 });
      await expect(dialog.getByTestId("input-folio-number")).toHaveValue(String(number));

      await dialog.getByTestId("input-folio-number").fill(String(number + 1));
      await dialog.getByRole("button", { name: /guardar|save|crear|create/i }).click();
      await expect(page.getByText(String(number + 1))).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    "an auxiliary start on a folio taken meanwhile keeps the text and starts on another folio",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts165a-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: (suffix + 1) % 10_000,
      });
      expect(notary.ok, notary.error).toBeTruthy();
      const folioType = await createFolioType(page, { name: `Aux ${suffix}`, isAuxiliary: true });
      expect(folioType.ok, folioType.error).toBeTruthy();
      const personId = notary.data!.personId;
      const typeId = folioType.data!.idFolioType;

      const taken = await createFolio(page, personId, {
        number: suffix % 10_000,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      const free = await createFolio(page, personId, {
        number: (suffix % 10_000) + 1,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(taken.ok && free.ok).toBeTruthy();

      await page.goto("/dashboard/protocol/auxiliary");
      const takenId = String(taken.data!.idFolio);
      const row = page.getByRole("row").filter({
        has: page.getByRole("cell", { name: takenId, exact: true }),
      });
      await expect(row).toBeVisible({ timeout: 10000 });
      await row.getByRole("button").click();
      const dialog = page.getByRole("dialog");
      await dialog.getByTestId("textarea-deed-body-auxiliary").fill(`acta ${suffix}`);

      const stolen = await apiPost(page, "/auxiliary-protocol/deeds", {
        idFolio: taken.data!.idFolio,
        body: `stolen ${suffix}`,
      });
      expect(stolen.status).toBe(201);

      await dialog.getByRole("button", { name: /crear|create/i }).click();
      await expect(page.locator("[data-sonner-toast]")).toBeVisible({ timeout: 10000 });
      await expect(dialog.getByTestId("textarea-deed-body-auxiliary")).toHaveValue(`acta ${suffix}`);
      await expect(dialog.getByTestId("select-folio-auxiliary")).toBeVisible();
      await dialog.getByTestId("select-folio-auxiliary").click();
      await page.getByRole("option", { name: new RegExp(`^${(suffix % 10_000) + 1} —`) }).click();
      await dialog.getByRole("button", { name: /crear|create/i }).click();
      await expect(dialog).toBeHidden({ timeout: 10000 });
    },
  );

  test(
    "a linked folio offers no delete",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts165d-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: (suffix + 2) % 10_000,
      });
      expect(notary.ok, notary.error).toBeTruthy();
      const folioType = await createFolioType(page, { name: `Linked ${suffix}`, isAuxiliary: false });
      expect(folioType.ok).toBeTruthy();
      const folio = await createFolio(page, notary.data!.personId, {
        number: suffix % 10_000,
        year: 2026,
        status: "Nuevo",
        typeFolioId: folioType.data!.idFolioType,
        notaryId: notary.data!.personId,
      });
      expect(folio.ok).toBeTruthy();
      const deed = await apiPost(page, "/deeds", {
        number: 1,
        dateDeedrecording: "2026-06-01",
        body: `TS-0165 linked ${suffix}`,
        status: "Sin Firmar",
        idFolio: folio.data!.idFolio,
      });
      expect(deed.status).toBe(201);

      await page.goto("/dashboard/administration/folios");
      const row = page.getByRole("row").filter({ hasText: `Linked ${suffix}` });
      await expect(row).toBeVisible({ timeout: 10000 });
      await expect(row.getByTestId("btn-delete-folio")).toBeDisabled();

      const refused = await apiDelete(page, `/folios/${folio.data!.idFolio}`);
      expect(refused.status).toBe(409);
    },
  );

  test(
    "fifty helper calls for one notary and year all answer 201",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts165u-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: (suffix + 3) % 10_000,
      });
      expect(notary.ok, notary.error).toBeTruthy();
      const folioType = await createFolioType(page, { name: `Unique ${suffix}`, isAuxiliary: false });
      expect(folioType.ok).toBeTruthy();
      for (let i = 0; i < 50; i++) {
        const created = await createFolio(page, notary.data!.personId, {
          year: 2026,
          status: "Nuevo",
          typeFolioId: folioType.data!.idFolioType,
          notaryId: notary.data!.personId,
        });
        expect(created.status, created.error ?? JSON.stringify(created.data)).toBe(201);
      }
    },
  );
});
