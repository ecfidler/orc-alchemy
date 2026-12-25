// The end-to-end pass of the Inventory (ORC-570, docs/design/inventory.md): the path of one user on one character. The
// user adds a wand and a custom item, equips the wand, spends its charges, gets them back at a rest, removes the custom
// item and brings it back, and moves the character to a second record with an export and an import. The fine checks of
// each part are in the unit tests of the part and in inventory-phone.spec.ts.

import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, statusLine, toast } from "./play-helpers.ts";

const FIGHTER = join(import.meta.dirname, "../../../fixtures/characters/fighter-1.strict.json");
const WAND = "Wand of Magic Missiles";
const WAND_COUNT = "item/other-magic-items/wand-of-magic-missiles";
const NOTES = "Blessed at the shrine of Lathander.";

const popup = (page: Page) => page.getByRole("dialog", { name: "Inventory", exact: true });
const itemPane = (page: Page) => popup(page).locator('[data-pane="item"]');
const row = (page: Page, name: string) => popup(page).locator("[data-item-row]").filter({ hasText: name });
const group = (page: Page, name: string) =>
  popup(page)
    .getByRole("group")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
const wandCount = (page: Page, left: number) => page.locator("[data-equipment-line]").getByRole("button", { name: `${WAND}, ${left} of 7 charges left` });
/** The first stored character, read from IndexedDB. */
const storedRecord = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ entity?: { values?: { itemFacts?: object } }; play?: { spent?: object } }>((resolve, reject) => {
        const open = indexedDB.open("alchemy-5e");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction("characters").objectStore("characters").getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result[0] ?? {});
          };
        };
      }),
  );
/** The facts of the items as text. */
const storedFacts = async (page: Page) => JSON.stringify((await storedRecord(page)).entity?.values?.itemFacts ?? null);
const storedSpent = async (page: Page) => (await storedRecord(page)).play?.spent ?? {};

async function openItem(page: Page, name: string) {
  await page
    .locator("[data-equipment-line]")
    .getByRole("button", { name: new RegExp(`^${name}( ×\\d+)?$`) })
    .click();
  await expect(itemPane(page).getByRole("heading", { name, exact: true })).toBeVisible();
}

/** Spends one charge of the wand with a click on a full circle. */
const spendInPanel = (page: Page) => itemPane(page).getByRole("slider", { name: "Charges" }).locator(".ui-slot-circle:not([data-marked])").first().click();

async function closePopup(page: Page) {
  await page.keyboard.press("Escape");
  await expect(popup(page)).toHaveCount(0);
}

test("a user adds, equips, spends, rests, removes with Undo, and the export brings the items to a new character", async ({ page }) => {
  // The path has two characters and two page loads.
  test.slow();
  await openWithValues(page, FIGHTER);
  const firstUrl = page.url();

  // Add the wand with the plus, and a custom item from the typed name.
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  const search = popup(page).getByRole("textbox", { name: "Search all items" });
  await search.fill(WAND);
  // The first row is the typed name as a custom item. The row of the item comes when the item data loads.
  const pluses = popup(page).getByRole("button", { name: `Add ${WAND}`, exact: true });
  await expect(pluses).toHaveCount(2);
  await pluses.last().click();
  await expect(statusLine(page)).toHaveText(`${WAND} added.`);
  await search.fill("Shrine water");
  await popup(page).getByRole("button", { name: "Add Shrine water", exact: true }).click();
  await expect(popup(page).getByText("2 items added", { exact: true })).toBeVisible();
  await popup(page).getByRole("button", { name: "Done", exact: true }).click();

  // The custom item gets a quantity and notes.
  await row(page, "Shrine water").click();
  await itemPane(page).getByRole("textbox", { name: "Quantity" }).fill("3");
  await page.keyboard.press("Enter");
  await expect(row(page, "Shrine water")).toHaveAccessibleName("Shrine water ×3");
  await itemPane(page).getByRole("textbox", { name: "Notes" }).fill(NOTES);
  await itemPane(page).getByRole("textbox", { name: "Notes" }).blur();

  // Equip the wand: it moves to the group Equipped.
  await row(page, WAND).click();
  await itemPane(page)
    .getByRole("checkbox", { name: `Equipped: ${WAND}` })
    .check();
  await expect(group(page, "Equipped").locator("[data-item-row]").filter({ hasText: WAND })).toBeVisible();

  // Spend a use in the panel. The record holds it after a reload.
  await spendInPanel(page);
  await closePopup(page);
  await expect(wandCount(page, 6)).toBeVisible();
  await expect.poll(() => storedSpent(page)).toEqual({ [WAND_COUNT]: 1 });
  await expect.poll(() => storedFacts(page)).toContain(NOTES);
  await page.reload();
  await expect(wandCount(page, 6)).toBeVisible();

  // A long rest with Dawn brings the use back.
  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await page.getByRole("menuitem", { name: "Long rest" }).click();
  const rest = page.getByRole("dialog", { name: "Long rest" });
  await expect(rest.getByRole("checkbox", { name: "Dawn came during the rest" })).toBeChecked();
  await rest.getByRole("button", { name: "Finish" }).click();
  await expect(statusLine(page)).toHaveText("Long rest finished.");
  await expect(wandCount(page, 7)).toBeVisible();
  await expect.poll(() => storedSpent(page)).toEqual({});

  // Remove the custom item. Its notes make the app ask first. Undo brings it back with them.
  await openItem(page, "Shrine water");
  await itemPane(page).getByRole("button", { name: "Remove", exact: true }).click();
  const question = page.getByRole("alertdialog", { name: "Remove Shrine water?" });
  await question.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(statusLine(page)).toHaveText("Shrine water removed.");
  await expect(row(page, "Shrine water")).toHaveCount(0);
  await expect.poll(() => storedFacts(page)).not.toContain(NOTES);
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Shrine water")).toHaveAccessibleName("Shrine water ×3");
  await closePopup(page);

  // Spend two uses for the export, so that the count is not at its start value.
  await openItem(page, WAND);
  for (let i = 0; i < 2; i++) await spendInPanel(page);
  await closePopup(page);
  await expect.poll(() => storedSpent(page)).toEqual({ [WAND_COUNT]: 2 });
  await expect.poll(() => storedFacts(page)).toContain(NOTES);

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const file = await (await downloading).path();
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(file);
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  expect(page.url()).not.toBe(firstUrl);

  // The new character has the equipped wand with its count, and the custom item with its quantity and its notes.
  await expect(wandCount(page, 5)).toBeVisible();
  await openItem(page, WAND);
  await expect(itemPane(page).getByRole("checkbox", { name: `Equipped: ${WAND}` })).toBeChecked();
  await expect(group(page, "Equipped").locator("[data-item-row]").filter({ hasText: WAND })).toBeVisible();
  await row(page, "Shrine water").click();
  await expect(itemPane(page)).toContainText("Custom item, gear");
  await expect(itemPane(page).getByRole("textbox", { name: "Quantity" })).toHaveValue("3");
  await expect(itemPane(page).getByRole("textbox", { name: "Notes" })).toHaveValue(NOTES);
});
