// A database that an app before the plain JSON record left (docs/design/2014-engine.md, "The stored form of a
// character"): version 4, with a character record of version 2 and an open draft. The sheet shows the play state of
// the draft, the first save writes version 3, and the old record stays in `old-characters`.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { vitals } from "./play-helpers.ts";

const ID = "11111111-2222-4333-8444-555555555555";
const VALUES = "~:orcpub.entity.strict/values";
const CURRENT = "~:orcpub.dnd.e5.character/current-hit-points";
const SLOTS_USED = "~:orcpub.dnd.e5.spells/slots-used";

const strict = JSON.parse(readFileSync(join(import.meta.dirname, "life-cleric-9.strict.json"), "utf8"));
const withValues = (values: Record<string, unknown>) => ({ ...strict, [VALUES]: { ...strict[VALUES], ...values } });

const RECORD = {
  format: "dmv-character",
  version: 2,
  rules: "2014",
  id: ID,
  name: "Ilsa Brightwater",
  updatedAt: "2026-10-03T00:00:00.000Z",
  legacyId: "17",
  entity: withValues({ [CURRENT]: 40 }),
};
/** The draft has later play state than the record: 30 hit points, two spent 1st-level slots, Bless and Prone. */
const DRAFT = {
  id: ID,
  updatedAt: "2026-10-04T00:00:00.000Z",
  entity: withValues({
    [CURRENT]: 30,
    [SLOTS_USED]: { "~:orcpub.dnd.e5.spells/slots-1": { "~#set": [0, 1] } },
    "~:orc-alchemy.play/concentration": "~:bless",
    "~:orc-alchemy.play/conditions": { "~#set": ["~:prone"] },
  }),
};

/** Makes the version 4 database on a blank page of the origin, before the app runs. */
async function seed(page: Page) {
  await page.route("**/blank", (route) => route.fulfill({ contentType: "text/html", body: "<title>Blank</title>" }));
  await page.goto("/blank");
  await page.evaluate(
    ({ record, draft }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e", 4);
        open.onupgradeneeded = () => {
          for (const name of ["characters", "summaries", "drafts", "packs", "magicItems", "formDrafts"]) open.result.createObjectStore(name, { keyPath: "id" });
          open.transaction!.objectStore("characters").put(record);
          open.transaction!.objectStore("drafts").put(draft);
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => resolve(open.result.close());
      }),
    { record: RECORD, draft: DRAFT },
  );
}

/** What a store has for the character, or null. */
const stored = (page: Page, store: "characters" | "drafts" | "old-characters") =>
  page.evaluate(
    ({ store, id }) =>
      new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const get = open.result.transaction(store).objectStore(store).get(id);
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            open.result.close();
            resolve(get.result ?? null);
          };
        };
      }),
    { store, id: ID },
  );

/** The text of the stat blocks, vitals and slots of the sheet. */
async function sheetValues(page: Page) {
  const slots = page.getByRole("slider", { name: "1st-level slots" });
  await expect(slots).toBeVisible();
  await expect(page.getByRole("button", { name: "Inventory", exact: true })).toBeVisible();
  return {
    vitals: await vitals(page).textContent(),
    armorClass: await page.getByRole("button", { name: /^Armor class, / }).getAttribute("aria-label"),
    hitPoints: await page.getByRole("button", { name: /^Hit points, / }).getAttribute("aria-label"),
    slots: await slots.getAttribute("aria-valuetext"),
    features: await page.getByRole("group", { name: "Features & traits" }).textContent(),
    equipment: await page.getByRole("group", { name: "Equipment", exact: true }).textContent(),
  };
}

test("an old record and its draft open on the sheet; the first save writes version 3 and keeps the old record and draft, and a reload shows the same values", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page);
  await page.goto(`/sheet/${ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "Ilsa Brightwater" })).toBeVisible();
  const opened = await sheetValues(page);
  expect(opened.hitPoints).toMatch(/^Hit points, 30 of \d+$/);
  expect(opened.slots).toBe("2 of 4 spent");

  await page.getByRole("button", { name: /^Hit points, / }).click();
  const popup = page.getByRole("dialog", { name: "Hit points" });
  await popup.getByRole("textbox", { name: "Amount" }).fill("5");
  await popup.getByRole("button", { name: "Heal", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Hit points, 35 of / })).toBeVisible();

  await expect
    .poll(() => stored(page, "characters"))
    .toMatchObject({
      version: 3,
      name: "Ilsa Brightwater",
      legacyId: "17",
      play: { currentHp: 35, slotsSpent: { regular: { 1: 2 }, pact: 0 }, concentration: "bless", conditions: ["prone"] },
    });
  expect(await stored(page, "old-characters")).toEqual({ ...RECORD, draft: DRAFT });
  await expect.poll(() => stored(page, "drafts")).toBeNull();

  const saved = await sheetValues(page);
  // The heal changes only the hit points.
  const hitPoints = opened.hitPoints?.replace("30", "35");
  expect(saved).toEqual({ ...opened, hitPoints, vitals: opened.vitals?.replace("30 / ", "35 / ") });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Ilsa Brightwater" })).toBeVisible();
  expect(await sheetValues(page)).toEqual(saved);
  expect(await stored(page, "old-characters")).toEqual({ ...RECORD, draft: DRAFT });
});
