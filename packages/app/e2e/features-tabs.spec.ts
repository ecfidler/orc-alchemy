// The tabs of the box "Features & traits" (ORC-472, docs/design/features-and-traits.md "The tabs" and "Groups"): the
// app tabs of a character, the open tab kept by the id of the character, the More menu of a row that does not fit, and
// nothing moves after a click on a cost button in a class tab. The pick groups and the short names are unit tests
// (features/tabs.test.ts).
//
// The characters are the fixtures of resources.spec.ts and of cast.spec.ts: cleric-6-paladin-4 has no race and no
// background, so it has no Race tab and no Background tab.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { boxLayout, openWithValues, showFeatures, statusLine, storedRecord } from "./play-helpers.ts";

const file = (name: string) => join(import.meta.dirname, `${name}.strict.json`);
const MONK = file("monk-20");
const CLERIC_PALADIN = file("cleric-6-paladin-4");
const FOUR_CLASSES = file("cleric-6-paladin-3-rogue-1-wizard-1");

async function open(page: Page, character: string) {
  await openWithValues(page, character);
  await showFeatures(page);
}

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const tabRow = (page: Page) => features(page).getByRole("tablist", { name: "Features & traits" });
const boxTab = (page: Page, name: string) => tabRow(page).getByRole("tab", { name, exact: true });
const panel = (page: Page) => features(page).getByRole("tabpanel");

test("a cleric 6 / paladin 4 has the tabs All, Cleric and Paladin; the open tab stays after a reload and the record does not change", async ({ page }) => {
  await open(page, CLERIC_PALADIN);
  await expect(tabRow(page).getByRole("tab")).toHaveText(["All", "Cleric", "Paladin"]);
  await expect(boxTab(page, "All")).toHaveAttribute("aria-selected", "true");
  await expect(features(page).getByRole("tabpanel", { name: "All" })).toBeVisible();
  const record = await storedRecord(page);

  await boxTab(page, "Cleric").click();
  await expect(features(page).getByRole("tabpanel", { name: "Cleric" })).toBeVisible();
  const divinity = panel(page)
    .locator(".ui-resource-group")
    .filter({ has: page.getByRole("group", { name: "Channel Divinity", exact: true }) });
  await expect(divinity.getByText("Turn Undead", { exact: true })).toBeVisible();
  await expect(divinity.getByRole("button", { name: /^Channel Divinity: Turn Undead: spend/ })).toHaveText("1 use");

  await page.reload();
  await expect(boxTab(page, "Cleric")).toHaveAttribute("aria-selected", "true");
  expect(await storedRecord(page)).toEqual(record);
});

test("a row with more tabs than its width has a More menu; a tab of the menu opens, and the More button shows its name", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, FOUR_CLASSES);
  const more = tabRow(page).getByRole("tab", { name: "More tabs" });
  await expect(more).toBeVisible();
  await expect(more).toHaveText("More tabs");
  // The text of a tab name is cut at 128px with three dots; its title is the full name.
  const style = await boxTab(page, "All").evaluate((tab) => {
    const { maxWidth, paddingLeft, paddingRight, textOverflow } = getComputedStyle(tab);
    return { name: Number.parseFloat(maxWidth) - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight), textOverflow };
  });
  expect(style).toEqual({ name: 128, textOverflow: "ellipsis" });
  await expect(boxTab(page, "Cleric")).toHaveAttribute("title", "Cleric");

  await more.click();
  const menu = page.getByRole("menu", { name: "More tabs" });
  const last = menu.getByRole("menuitemradio").last();
  const name = (await last.textContent()) ?? "";
  await last.click();
  await expect(menu).toHaveCount(0);
  const named = tabRow(page).getByRole("tab", { name, exact: true });
  await expect(named).toHaveAttribute("aria-selected", "true");
  await expect(named).toHaveText(name);
  await expect(features(page).getByRole("tabpanel", { name, exact: true })).toBeVisible();
});

test("nothing in the box moves after a click on a cost button in the Monk tab", async ({ page }) => {
  await open(page, MONK);
  await boxTab(page, "Monk").click();
  const flurry = panel(page).getByRole("button", { name: /^Flurry of Blows: spend/ });
  await expect(flurry).toHaveText("1 ki point");
  const before = await boxLayout(page);
  await flurry.click();
  await expect(statusLine(page)).toHaveText("Flurry of Blows: 1 ki point spent, 19 left.");
  expect(await boxLayout(page)).toEqual(before);
  await expect(panel(page).getByRole("button", { name: "Ki, 19 of 20 ki points left" })).toBeVisible();
  expect(await boxLayout(page)).toEqual(before);
});
