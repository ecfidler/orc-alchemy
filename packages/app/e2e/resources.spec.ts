// The resource control on the sheet (ORC-469, docs/design/features-and-traits.md "The resource control" and "The All
// tab"): the section Resources, the cost buttons of the options, the status toast, and nothing moves. A slot cost
// (ORC-470, "A slot cost"): the button "Spend a slot" and its menu of the slot levels.
//
// The characters are made with packages/app/src/resources/test-characters.ts and the engine, and saved with
// JSON.stringify of the strict entity: monk-20 (Way of the Open Hand), cleric-6-paladin-4 (Life Domain, Oath of
// Devotion), sorcerer-6 (Draconic Bloodline), paladin-5 (Oath of Devotion) and paladin-5-warlock-5 (Oath of
// Devotion, the Fiend), each with the standard scores of 15 and a character name.
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { layoutOf, openWithValues, statusLine, storedValues } from "./play-helpers.ts";

const file = (name: string) => join(import.meta.dirname, `${name}.strict.json`);
const MONK = file("monk-20");
const CLERIC_PALADIN = file("cleric-6-paladin-4");
const SORCERER = file("sorcerer-6");
const PALADIN = file("paladin-5");
const PALADIN_WARLOCK = file("paladin-5-warlock-5");

async function open(page: Page, character: string) {
  await openWithValues(page, character);
  // A narrow sheet has the features in a tab.
  const tab = page.getByRole("tab", { name: "Features" });
  if (await tab.isVisible()) await tab.click();
}

const features = (page: Page) => page.getByRole("group", { name: "Features & traits" });
const bubble = (page: Page, name: string) => features(page).getByRole("group", { name, exact: true });
const cost = (page: Page, option: string) => features(page).getByRole("button", { name: new RegExp(`^${option}: spend`) });
/**
 * The place and size of each part of the box. The status toast is not in it. An open popup adds its focus guards and
 * the span that owns its portal next to its button, clipped spans that take no space: they are left out. The hidden
 * name of the open tab of the tab row (ORC-472) takes no space, and its box of 0 is at the top left of the page: it is
 * left out too.
 */
const boxLayout = (page: Page) => layoutOf(features(page), "[data-base-ui-focus-guard], span[aria-owns], [hidden]");

test("a monk 20 spends ki points from the buttons of its options; the Ki count changes and saves", async ({ page }) => {
  await open(page, MONK);
  await expect(features(page).getByRole("heading", { level: 3 })).toHaveText([
    "Resources",
    "Actions",
    "Bonus Actions",
    "Reactions",
    "Features, Traits, and Feats",
  ]);
  const ki = bubble(page, "Ki");
  await expect(ki.getByRole("button", { name: "Ki, 20 of 20 ki points left" })).toBeVisible();
  await expect(ki.locator(".ui-use-bubble-unit")).toHaveText("ki points");
  await expect(cost(page, "Flurry of Blows")).toHaveText("1 ki point");
  await cost(page, "Flurry of Blows").click();
  await expect(statusLine(page)).toHaveText("Flurry of Blows: 1 ki point spent, 19 left.");
  await cost(page, "Quivering Palm").click();
  await expect(statusLine(page)).toHaveText("Quivering Palm: 3 ki points spent, 16 left.");
  await expect(ki.getByRole("button", { name: "Ki, 16 of 20 ki points left" })).toBeVisible();
  // The minus button of the count shows no text.
  await ki.getByRole("button", { name: "Spend 1 Ki" }).click();
  await expect(statusLine(page)).toHaveText("");
  await expect.poll(async () => (await storedValues(page))["~:orc-alchemy.play/spent"]).toEqual({ "resource/monk/ki": 5 });
  await page.reload();
  await expect(bubble(page, "Ki").getByRole("button", { name: "Ki, 15 of 20 ki points left" })).toBeVisible();
});

test("a cleric 6 / paladin 4 has one Channel Divinity entry; the options of both classes spend from it", async ({ page }) => {
  await open(page, CLERIC_PALADIN);
  await expect(bubble(page, "Channel Divinity")).toHaveCount(1);
  const count = bubble(page, "Channel Divinity").getByRole("slider", { name: "Channel Divinity" });
  await expect(cost(page, "Channel Divinity: Turn Undead")).toHaveText("1 Channel Divinity");
  await cost(page, "Channel Divinity: Turn Undead").click();
  await expect(count).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  await cost(page, "Channel Divinity: Sacred Weapon").click();
  await expect(statusLine(page)).toHaveText("Channel Divinity: Sacred Weapon: 1 use spent, 0 left.");
  await expect(count).toHaveAttribute("aria-valuetext", "2 of 2 spent");
  await expect(bubble(page, "Channel Divinity")).toHaveAttribute("data-spent", "");
  await expect(cost(page, "Channel Divinity: Turn the Unholy")).toBeDisabled();
  await expect.poll(async () => (await storedValues(page))["~:orc-alchemy.play/spent"]).toEqual({ "shared/channel-divinity": 2 });
});

test("nothing in the box moves after a click on a cost button, on a circle, or on the minus of a pool", async ({ page }) => {
  await open(page, MONK);
  const before = await boxLayout(page);
  await cost(page, "Flurry of Blows").click();
  await expect(statusLine(page)).toHaveText("Flurry of Blows: 1 ki point spent, 19 left.");
  expect(await boxLayout(page)).toEqual(before);
  await bubble(page, "Ki").getByRole("button", { name: "Spend 1 Ki" }).click();
  await expect(bubble(page, "Ki").getByRole("button", { name: "Ki, 18 of 20 ki points left" })).toBeVisible();
  expect(await boxLayout(page)).toEqual(before);

  await open(page, CLERIC_PALADIN);
  const start = await boxLayout(page);
  await bubble(page, "Channel Divinity").locator(".ui-slot-circle").first().click();
  await expect(bubble(page, "Channel Divinity").getByRole("slider")).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  expect(await boxLayout(page)).toEqual(start);
  // The last use: the bubble is spent, and the buttons are disabled in their place.
  await cost(page, "Channel Divinity: Preserve Life").click();
  await expect(cost(page, "Channel Divinity: Preserve Life")).toBeDisabled();
  expect(await boxLayout(page)).toEqual(start);
});

test("a chosen cost opens a popup with a number field and Spend; the box does not move", async ({ page }) => {
  await open(page, SORCERER);
  const before = await boxLayout(page);
  await expect(cost(page, "Flexible Casting")).toHaveText("Spend sorcery points…");
  await cost(page, "Flexible Casting").click();
  const popup = page.getByRole("dialog", { name: "Flexible Casting: sorcery points to spend" });
  await expect(popup).toBeVisible();
  expect(await boxLayout(page)).toEqual(before);
  await popup.getByRole("textbox", { name: "Sorcery points to spend" }).fill("2");
  await popup.getByRole("button", { name: "Spend", exact: true }).click();
  await expect(popup).toHaveCount(0);
  await expect(statusLine(page)).toHaveText("Flexible Casting: 2 sorcery points spent, 4 left.");
  await expect(bubble(page, "Sorcery Points").getByRole("slider")).toHaveAttribute("aria-valuetext", "2 of 6 spent");
  expect(await boxLayout(page)).toEqual(before);
});

const slotButton = (page: Page) => features(page).getByRole("button", { name: "Divine Smite: spend a slot" });
const slotMenu = (page: Page) => page.getByRole("menu", { name: "Divine Smite: spend a slot" });
const sheetSlider = (page: Page, name: string) => page.getByRole("group", { name: "Spellcasting", exact: true }).getByRole("slider", { name });

test("a paladin 5 spends a 2nd-level slot from Divine Smite; the Spellcasting section shows it, and nothing moves", async ({ page }) => {
  await open(page, PALADIN);
  const before = await boxLayout(page);
  await expect(slotButton(page)).toHaveText("Spend a slot");
  await slotButton(page).click();
  await expect(slotMenu(page).getByRole("menuitem")).toHaveText([/^1st level\s*4 left$/, /^2nd level\s*2 left$/]);
  expect(await boxLayout(page)).toEqual(before);
  await slotMenu(page)
    .getByRole("menuitem", { name: /^2nd level/ })
    .click();
  await expect(slotMenu(page)).toHaveCount(0);
  await expect(statusLine(page)).toHaveText("Divine Smite: 2nd-level slot spent, 1 left.");
  await expect(sheetSlider(page, "2nd-level slots")).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  expect(await boxLayout(page)).toEqual(before);
  await expect
    .poll(async () => (await storedValues(page))["~:orcpub.dnd.e5.spells/slots-used"])
    .toEqual({ "~:orcpub.dnd.e5.spells/slots-2": { "~#set": [0] } });
  // A click on the slot circle gives it back.
  await sheetSlider(page, "2nd-level slots").locator(".ui-slot-circle").first().click();
  await expect(sheetSlider(page, "2nd-level slots")).toHaveAttribute("aria-valuetext", "0 of 2 spent");
});

test("a paladin 5 / warlock 5 has the entry Pact in the menu; the keyboard picks it", async ({ page }) => {
  await open(page, PALADIN_WARLOCK);
  await slotButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(slotMenu(page).getByRole("menuitem")).toHaveText([/^1st level/, /^2nd level/, /^Pact \(3rd\)\s*2 left$/]);
  await page.keyboard.press("End");
  await expect(slotMenu(page).getByRole("menuitem", { name: /^Pact/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(statusLine(page)).toHaveText("Divine Smite: pact slot (3rd) spent, 1 left.");
  await expect(slotButton(page)).toBeFocused();
  await expect(sheetSlider(page, "Pact slots, 3rd level")).toHaveAttribute("aria-valuetext", "1 of 2 spent");
});
