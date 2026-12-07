/**
 * TS-0160 - Correlative deed numbering (CU86)
 *
 * Black-box contract of the running API. Unit tests cover the use case in
 * isolation; this spec is the gap: creating a deed linked to a folio must
 * reject a duplicate number (409) and an unjustified gap (400), and accept
 * the next number and a skip that carries a justification in notes.
 *
 * Use case: CU86. Level: API via the UI origin (Playwright request).
 * Tag: @regression
 */
import { test, expect } from "@playwright/test";
import {
  apiPost,
  createFolio,
  createFolioType,
  createPerson,
  uniqueId,
  type ApiResult,
} from "./setup/api-helpers";
import { authenticateAsAdmin } from "./setup/auth";

test.describe("TS-0160 - Correlative deed numbering", () => {
  test(
    "CU86 rejects a duplicate and an unjustified gap, and accepts the next number and a justified skip",
    { tag: ["@regression"] },
    async ({ page }) => {
      await authenticateAsAdmin(page);
      const suffix = uniqueId();
      const notary = await createPerson(page, {
        firstName: "Notary",
        lastName: `Cu86-${suffix}`,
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

      async function newFolio(): Promise<number> {
        const created = await createFolio(page, personId, {
          year: 2026,
          status: "Nuevo",
          typeFolioId: typeId,
          notaryId: personId,
        });
        expect(created.ok, created.error ?? JSON.stringify(created.data)).toBeTruthy();
        return created.data!.idFolio;
      }

      async function createDeed(number: number, idFolio: number, notes?: string): Promise<ApiResult> {
        return apiPost(page, "/deeds", {
          number,
          dateDeedrecording: "2026-06-01",
          body: `CU86 deed ${suffix} number ${number}`,
          status: "Sin Firmar",
          idFolio,
          ...(notes ? { notes } : {}),
        });
      }

      const first = await createDeed(1, await newFolio());
      expect(first.status, JSON.stringify(first.data)).toBe(201);

      const duplicate = await createDeed(1, await newFolio());
      expect(duplicate.status, JSON.stringify(duplicate.data)).toBe(409);

      const gap = await createDeed(5, await newFolio());
      expect(gap.status, JSON.stringify(gap.data)).toBe(400);

      const next = await createDeed(2, await newFolio());
      expect(next.status, JSON.stringify(next.data)).toBe(201);

      const justified = await createDeed(
        5,
        await newFolio(),
        "Voided intermediate numbers did not pass (CU86)",
      );
      expect(justified.status, JSON.stringify(justified.data)).toBe(201);
    },
  );
});
