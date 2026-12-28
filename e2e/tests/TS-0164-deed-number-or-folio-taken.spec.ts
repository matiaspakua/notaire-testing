/**
 * TS-0164 — a taken deed number or folio on the deeds page (CU86, CU87, #2614).
 * The page shows the reason, keeps the typed data, and the corrected deed is saved.
 * The second test repeats the DeedService.save paths on the full system.
 */
import { test, expect } from "@playwright/test";
import {
  apiGet,
  apiPost,
  apiPut,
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

  test(
    "the deed save paths refuse a taken number or folio on the full system",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Ts164api-${suffix}`,
        isClient: false,
        notaryRegistrationNumber: (suffix + 7) % 10_000,
      });
      expect(notary.ok, notary.error ?? JSON.stringify(notary.data)).toBeTruthy();
      const folioType = await createFolioType(page, {
        name: `Api protocol ${suffix}`,
        isAuxiliary: false,
      });
      expect(folioType.ok, folioType.error ?? JSON.stringify(folioType.data)).toBeTruthy();
      const personId = notary.data!.personId;
      const typeId = folioType.data!.idFolioType;
      const marker = `TS-0164 api ${suffix}`;

      const raceFolios = [];
      for (let i = 0; i < 20; i++) {
        const folio = await createFolio(page, personId, {
          number: 1000 + i,
          year: 2026,
          status: "Nuevo",
          typeFolioId: typeId,
          notaryId: personId,
        });
        expect(folio.ok, folio.error ?? JSON.stringify(folio.data)).toBeTruthy();
        raceFolios.push(folio.data!.idFolio);
      }

      const raced = await Promise.all(
        raceFolios.map((idFolio) =>
          apiPost(page, "/deeds", {
            number: 1,
            dateDeedrecording: "2026-06-01",
            body: `${marker} race`,
            status: "Sin Firmar",
            idFolio,
          }),
        ),
      );
      const created = raced.filter((answer) => answer.status === 201);
      const refused = raced.filter((answer) => answer.status === 409);
      expect(created, JSON.stringify(raced.map((answer) => answer.status))).toHaveLength(1);
      expect(refused).toHaveLength(19);
      expect(raced.every((answer) => answer.status !== 500)).toBeTruthy();

      const search = await apiGet<Array<{ body?: string; number?: number }>>(
        page,
        "/deeds/search?number=1",
      );
      expect(search.status).toBe(200);
      const ours = (search.data ?? []).filter((deed) => (deed.body ?? "").includes(marker));
      expect(ours).toHaveLength(1);

      const firstFolio = await createFolio(page, personId, {
        number: 2001,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      const secondFolio = await createFolio(page, personId, {
        number: 2002,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(firstFolio.ok && secondFolio.ok).toBeTruthy();
      const firstDeed = await apiPost<{ idDeed: number }>(page, "/deeds", {
        number: 2,
        dateDeedrecording: "2026-06-01",
        body: `${marker} first`,
        status: "Sin Firmar",
        idFolio: firstFolio.data!.idFolio,
      });
      const secondDeed = await apiPost<{ idDeed: number }>(page, "/deeds", {
        number: 3,
        dateDeedrecording: "2026-06-01",
        body: `${marker} second`,
        status: "Sin Firmar",
        idFolio: secondFolio.data!.idFolio,
      });
      expect(firstDeed.status).toBe(201);
      expect(secondDeed.status).toBe(201);

      const takenEdit = await apiPut(page, `/deeds/${secondDeed.data!.idDeed}`, {
        number: 2,
        dateDeedrecording: "2026-06-01",
        body: `${marker} second`,
        status: "Sin Firmar",
        idFolio: secondFolio.data!.idFolio,
      });
      expect(takenEdit.status).toBe(409);
      expect(JSON.stringify(takenEdit.data ?? takenEdit.error)).toMatch(/2/);

      const missingDate = await apiPut(page, `/deeds/${secondDeed.data!.idDeed}`, {
        number: 3,
        body: `${marker} second`,
        status: "Sin Firmar",
        idFolio: secondFolio.data!.idFolio,
      });
      expect(missingDate.status).toBe(400);

      const unchanged = await apiPut(page, `/deeds/${secondDeed.data!.idDeed}`, {
        number: 3,
        dateDeedrecording: "2026-06-01",
        body: `${marker} second`,
        status: "Sin Firmar",
        idFolio: secondFolio.data!.idFolio,
      });
      expect(unchanged.status).toBe(200);

      const stored = await apiGet<{ number: number; body: string }>(
        page,
        `/deeds/${secondDeed.data!.idDeed}`,
      );
      expect(stored.data?.number).toBe(3);
      expect(stored.data?.body).toBe(`${marker} second`);

      const auxType = await createFolioType(page, {
        name: `Api aux ${suffix}`,
        isAuxiliary: true,
      });
      expect(auxType.ok).toBeTruthy();
      const auxFolio = await createFolio(page, personId, {
        number: 2001,
        year: 2026,
        status: "Nuevo",
        typeFolioId: auxType.data!.idFolioType,
        notaryId: personId,
      });
      expect(auxFolio.ok, auxFolio.error ?? JSON.stringify(auxFolio.data)).toBeTruthy();

      const typeNow = await apiGet<{ name: string; version: number; isAuxiliary: boolean }>(
        page,
        `/folio-types/${typeId}`,
      );
      expect(typeNow.status).toBe(200);
      const moved = await apiPut(page, `/folio-types/${typeId}`, {
        name: typeNow.data!.name,
        enabled: true,
        isAuxiliary: true,
        version: typeNow.data!.version,
      });
      expect(moved.status).toBe(409);
      const typeAfter = await apiGet<{ isAuxiliary: boolean }>(page, `/folio-types/${typeId}`);
      expect(typeAfter.data?.isAuxiliary).toBeFalsy();

      const shared = await createFolio(page, personId, {
        number: 3001,
        year: 2026,
        status: "Nuevo",
        typeFolioId: typeId,
        notaryId: personId,
      });
      expect(shared.ok).toBeTruthy();
      const twoDeeds = await Promise.all([
        apiPost(page, "/deeds", {
          number: 4,
          dateDeedrecording: "2026-06-01",
          body: `${marker} share-a`,
          status: "Sin Firmar",
          idFolio: shared.data!.idFolio,
        }),
        apiPost(page, "/deeds", {
          number: 5,
          dateDeedrecording: "2026-06-01",
          body: `${marker} share-b`,
          status: "Sin Firmar",
          notes: "justified skip",
          idFolio: shared.data!.idFolio,
        }),
      ]);
      const shareCreated = twoDeeds.filter((answer) => answer.status === 201);
      const shareRefused = twoDeeds.filter((answer) => answer.status === 409);
      expect(shareCreated).toHaveLength(1);
      expect(shareRefused).toHaveLength(1);

      const beforeUnknown = await apiGet<Array<{ body?: string }>>(page, "/deeds/search?number=8");
      const unknown = await apiPost(page, "/deeds", {
        number: 8,
        dateDeedrecording: "2026-06-01",
        body: `${marker} missing-folio`,
        status: "Sin Firmar",
        idFolio: 1_999_999_999,
      });
      expect(unknown.status).toBeGreaterThanOrEqual(400);
      expect(unknown.status).toBeLessThan(500);
      const afterUnknown = await apiGet<Array<{ body?: string }>>(page, "/deeds/search?number=8");
      const missing = (afterUnknown.data ?? []).filter((deed) =>
        (deed.body ?? "").includes(`${marker} missing-folio`),
      );
      expect(missing).toHaveLength(0);
      expect((beforeUnknown.data ?? []).length).toBeGreaterThanOrEqual(0);
    },
  );
});
