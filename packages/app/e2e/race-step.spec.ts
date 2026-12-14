// The Race step, in a browser (ORC-348, docs/design/character-builder.md "The Background and Race steps", "Custom
// Origin", "No layout shift"): a pick from the list with a detail panel, Draconic Ancestry in Choices, a race with one
// subrace (a fact of the panel) and with two (a Subrace row), the lines of a Half-Elf to other steps, the Custom Origin
// row, and the Customize buttons of the block.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { ashDwarfOrcbrew } from "../src/engine/test-races.ts";
import { addFirstClass, newCharacter, openStep, pickIn, section, startCustomOrigin } from "./builder-helpers.ts";
import { summaryCard } from "./sheet-panel.ts";

const PACK = "Vale of Ash";

/** A pack with a subrace of the SRD Dwarf: with it, the Dwarf has two subraces, Hill Dwarf and Ash Dwarf. */
const ORCBREW = ashDwarfOrcbrew(PACK);

/** Makes a new Fighter and opens the Race step; with `pack`, after the load of the pack with Ash Dwarf. */
async function fighterOnRace(page: Page, pack = false) {
  if (pack) {
    await page.goto("/import");
    await page.getByLabel("Load homebrew file").setInputFiles({ name: `${PACK}.orcbrew`, mimeType: "application/octet-stream", buffer: Buffer.from(ORCBREW) });
    await expect(page.getByRole("region", { name: "Import log" })).toBeVisible();
  }
  await newCharacter(page);
  await addFirstClass(page, "Fighter");
  await openStep(page, "Race");
}

const race = (page: Page) => section(page, "Race");
const list = (page: Page) => race(page).locator(".ui-list-panel-list");
const panel = (page: Page) => race(page).locator(".ui-list-panel-detail");
const row = (page: Page, name: string) => list(page).getByRole("button", { name, exact: true });
const heading = (page: Page) => race(page).getByRole("heading", { level: 3 });
const fact = (page: Page, term: string) => panel(page).locator("dt", { hasText: term }).locator("xpath=following-sibling::dd[1]");
const box = async (locator: Locator) => {
  const b = (await locator.boundingBox())!;
  return [b.x, b.y, b.width, b.height];
};

/** Shows the race in the panel, and waits for its facts, which load after the name. */
async function show(page: Page, name: string) {
  await row(page, name).click();
  await expect(panel(page).getByRole("heading", { level: 4 })).toHaveText(name);
  if (name !== "Custom Origin") await expect(panel(page).getByRole("term").first()).toBeVisible();
}

test("a race from the list: the panel shows its facts and traits, and Choose makes the pick, with the focus on Change", async ({ page }) => {
  await fighterOnRace(page);
  await expect(heading(page)).toHaveText("Race,1 left");
  // The panel opens on the first race, with no pick (ORC-488).
  await expect(panel(page).getByRole("heading", { level: 4 })).toHaveText("Dragonborn");
  await expect(row(page, "Dragonborn")).toHaveAttribute("aria-current", "true");
  await show(page, "Tiefling");
  await expect(row(page, "Tiefling")).toHaveAttribute("aria-current", "true");
  await expect(fact(page, "Ability scores")).toHaveText("Charisma +2, Intelligence +1");
  await expect(fact(page, "Size, speed")).toHaveText("Medium, 30 ft.");
  await expect(panel(page)).toContainText("Darkvision.");
  await panel(page).getByRole("button", { name: "Choose Tiefling" }).click();
  await expect(heading(page)).toHaveText("Tiefling,Done");
  await expect(race(page).getByRole("button", { name: "Change Race" })).toBeFocused();
  await expect(race(page).locator(".ui-list-panel")).toHaveCount(0);
  await expect(summaryCard(page).getByLabel("Race", { exact: true })).toHaveText("Tiefling");
  // The Tiefling has no choice: the block has no Choices, and one line says it gives no pick on another step.
  await expect(race(page).getByRole("heading", { name: "Choices", exact: true })).toHaveCount(0);
  await expect(race(page)).toContainText("This race gives no pick on another step.");
});

test("Dragonborn: Draconic Ancestry is in Choices with the control of its rule, and a pick there moves nothing above it", async ({ page }) => {
  await fighterOnRace(page);
  await pickIn(race(page), "Dragonborn");
  await expect(heading(page)).toHaveText("Dragonborn,1 left");
  const ancestry = section(page, "Draconic Ancestry");
  await expect(race(page).getByRole("region", { name: "Choices", exact: true })).toContainText("Draconic Ancestry");
  // Ten options and one pick: a Choose button that opens a list.
  await expect(ancestry.getByRole("button", { name: "Choose Draconic Ancestry" })).toBeVisible();
  const header = race(page).locator("h3");
  const title = race(page).getByRole("heading", { name: "Choices", exact: true });
  const before = [await box(header), await box(title), await box(ancestry.getByRole("heading").first())];
  await pickIn(ancestry, "Red");
  await expect(heading(page)).toHaveText("Dragonborn,Done");
  await expect(ancestry.getByRole("heading").first()).toHaveText("Draconic Ancestry,Done");
  expect([await box(header), await box(title), await box(ancestry.getByRole("heading").first())]).toEqual(before);
});

test("Dwarf with one subrace: the panel shows Hill Dwarf as a fact, and the pick picks it too, with no Subrace row", async ({ page }) => {
  await fighterOnRace(page);
  await show(page, "Dwarf");
  await expect(fact(page, "Subrace")).toHaveText("Hill Dwarf: Wisdom +1");
  await panel(page).getByRole("button", { name: "Choose Dwarf" }).click();
  // The header names the one subrace under the race (ORC-488).
  await expect(heading(page)).toHaveText("Dwarf,Hill Dwarf,Done");
  await expect(page.getByRole("region", { name: /^Subrace/ })).toHaveCount(0);
  await expect(summaryCard(page).getByLabel("Race", { exact: true })).toHaveText("Dwarf (Hill Dwarf)");
  // The tool of the Dwarf is a line to Proficiencies.
  await expect(race(page).getByRole("list", { name: "You gain these choices in other steps" }).getByRole("listitem")).toHaveText(["Tools,Proficiencies"]);
});

test("Dwarf with two subraces (a pack subrace): no Subrace fact, and a Subrace row in Choices after the pick", async ({ page }) => {
  await fighterOnRace(page, true);
  await show(page, "Dwarf");
  await expect(panel(page).getByRole("term")).toHaveText(["Ability scores", "Size, speed", "Languages", "Tools", "Weapons"]);
  await panel(page).getByRole("button", { name: "Choose Dwarf" }).click();
  await expect(heading(page)).toHaveText("Dwarf,1 left");
  const subrace = section(page, "Subrace");
  await expect(subrace.getByRole("button")).toHaveText(["Ash Dwarf", "Hill Dwarf"]);
  await pickIn(subrace, "Ash Dwarf");
  await expect(heading(page)).toHaveText("Dwarf,Done");
  await expect(summaryCard(page).getByLabel("Race", { exact: true })).toHaveText("Dwarf (Ash Dwarf)");
});

test("the panel shows the traits that the engine gives: the Breath Weapon, the hit points of Hill Dwarf, and the Tiefling's", async ({ page }) => {
  await fighterOnRace(page);
  const trait = (name: string) =>
    panel(page)
      .getByRole("listitem")
      .filter({ has: page.locator("b", { hasText: `${name}.` }) });
  await show(page, "Dragonborn");
  await expect(trait("Breath Weapon")).toContainText("Your Draconic Ancestry gives the area, the saving throw and the damage type.");
  await expect(trait("Damage Resistance")).toHaveText("Damage Resistance. You have resistance to the damage type of your Draconic Ancestry.");
  await show(page, "Dwarf");
  await expect(trait("Hit Points")).toHaveText("Hit Points. Your hit point maximum increases by 1 for each of your levels.");
  await expect(fact(page, "Weapons")).toHaveText("Battleaxe, Handaxe, Light hammer, Warhammer");
  await show(page, "Tiefling");
  // The SRD text of the Compendium, which says the level of each spell (ORC-503).
  await expect(trait("Hellish Resistance")).toHaveText("Hellish Resistance. You have resistance to fire damage.");
  await expect(trait("Infernal Legacy")).toContainText("When you reach 3rd level, you can cast the hellish rebuke spell");
});

test("an SRD race shows the SRD text of the Compendium for its traits (ORC-503)", async ({ page }) => {
  await fighterOnRace(page);
  const trait = (name: string) =>
    panel(page)
      .getByRole("listitem")
      .filter({ has: page.locator("b", { hasText: `${name}.` }) });
  await show(page, "Elf");
  await expect(trait("Fey Ancestry")).toHaveText(
    "Fey Ancestry. You have advantage on saving throws against being charmed, and magic can\u2019t put you to sleep.",
  );
  await expect(trait("Trance")).toContainText("Elves don\u2019t need to sleep. Instead, they meditate deeply");
  await show(page, "Gnome");
  await expect(trait("Gnome Cunning")).toHaveText("Gnome Cunning. You have advantage on all Intelligence, Wisdom, and Charisma saving throws against magic.");
});

test("Half-Elf: the panel shows the ability scores and the languages to choose", async ({ page }) => {
  await fighterOnRace(page);
  await show(page, "Half-Elf");
  await expect(fact(page, "Ability scores")).toHaveText("Charisma +2; +1 to two of your choice");
  await expect(fact(page, "Languages")).toHaveText("Common, Elvish; One of your choice");
});

test("the list and the panel keep their size while the shown race changes, also for the Custom Origin row, and nothing above them moves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await fighterOnRace(page);
  const title = page.getByRole("region", { name: "Builder" }).getByRole("heading", { level: 2 });
  const before = [await box(list(page)), await box(panel(page)), await box(title), await box(heading(page))];
  expect(before[0].slice(2)).toEqual([250, 440]);
  expect(before[1][3]).toBe(440);
  for (const name of ["Dwarf", "Half-Elf", "Custom Origin", "Human", "Dragonborn"]) {
    await show(page, name);
    expect([await box(list(page)), await box(panel(page)), await box(title), await box(heading(page))]).toEqual(before);
  }
  // The Custom Origin row is the last, below the rows that scroll.
  const rows = await box(race(page).locator(".ui-list-panel-rows"));
  const fixed = await box(row(page, "Custom Origin"));
  expect(fixed[1]).toBeGreaterThanOrEqual(rows[1] + rows[3]);
});

test("Custom Origin: the fixed row says what it is, its button opens the dialog, and the block of the copy shows Edit custom origin", async ({ page }) => {
  await fighterOnRace(page);
  await show(page, "Custom Origin");
  await expect(panel(page)).toContainText("A custom origin is not saved to your homebrew content.");
  await expect(row(page, "Custom Origin").locator("svg")).toHaveCount(1);
  await startCustomOrigin(race(page));
  const dialog = page.getByRole("dialog", { name: "Custom Origin" });
  await pickOptionIn(page, dialog.getByRole("combobox", { name: "Base race" }), "Half-Orc");
  await pickOptionIn(page, dialog.getByRole("combobox", { name: "+2 bonus, Half-Orc gives Strength" }), "Dexterity");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  const edit = race(page).getByRole("button", { name: "Edit custom origin Half-Orc (Custom Origin)" });
  await expect(edit).toBeFocused();
  await expect(edit).toHaveText("Edit custom origin");
  await expect(heading(page)).toHaveText(/^Half-Orc \(Custom Origin\)/);
});

test("Customize of a race opens from the block, and the block of the copy shows Edit custom", async ({ page }) => {
  await fighterOnRace(page);
  await pickIn(race(page), "Dwarf");
  await race(page).getByRole("button", { name: "Customize Dwarf" }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Dwarf" });
  await expect(dialog.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Dwarf (Custom)");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  const edit = race(page).getByRole("button", { name: "Edit custom Dwarf (Custom)" });
  await expect(edit).toBeFocused();
  await expect(edit).toHaveText("Edit custom");
});

/** Picks the option of a select (a combobox) with the mouse. */
async function pickOptionIn(page: Page, select: Locator, name: string) {
  await select.click();
  await page.getByRole("option", { name, exact: true }).click();
  await expect(select).toHaveText(name);
}
