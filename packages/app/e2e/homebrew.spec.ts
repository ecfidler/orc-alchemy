import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pickFromPicker, pickOption } from "@orc-alchemy/ui/testing/playwright";
import { type Download, expect, type Page, test } from "@playwright/test";
import { bonusStr } from "../src/engine/sheet-text.ts";
import { addFirstClass, newCharacter } from "./builder-helpers.ts";
import { expectNoteClearOfContent } from "./notes.ts";

const orcbrewDir = join(import.meta.dirname, "../../../fixtures/orcbrew");

test("a chosen homebrew pack is listed until My Content deletes it", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "warlock-test-content.orcbrew"));

  await expect(page.getByRole("listitem", { name: "warlock-test-content" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Import log" })).toContainText("Import successful");

  await page.getByRole("link", { name: "My Content" }).first().click();
  await page.getByRole("link", { name: "warlock-test-content" }).click();
  await page.getByRole("button", { name: "Delete the pack" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/content$/);
  await expect(page.getByText(/There is no homebrew in this browser/)).toBeVisible();
  await page.goto("/import");
  await expect(page.getByRole("list", { name: "Homebrew packs" })).toHaveCount(0);
});

/** The On box of a pack in the packs table of My Content. */
const packEnabled = (page: Page, pack: string) => page.getByRole("checkbox", { name: `${pack} in characters` });

test("a loaded pack and its enabled flag survive a reload", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "warlock-test-content.orcbrew"));
  await expect(page.getByRole("listitem", { name: "warlock-test-content" })).toBeVisible();
  await page.goto("/content");
  const enabled = packEnabled(page, "warlock-test-content");
  await expect(enabled).toBeChecked();

  await page.reload();
  await expect(enabled).toBeChecked();
  // The checkbox changes once the flag is stored, so check it after the click.
  await enabled.click();
  await expect(enabled).not.toBeChecked();

  await page.reload();
  await expect(enabled).not.toBeChecked();
});

// ORC-72, ORC-73: an item turned off on My Content, and a pack exported from it and loaded in an empty browser.
test("My Content disables an item, and a pack's export loads back in an empty browser with the item still disabled", async ({ page, browser }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "duplicate-external-b.orcbrew"));
  await expect(page.getByRole("listitem", { name: "duplicate-external-b" })).toBeVisible();
  await page.goto("/content/pack/duplicate-external-b");

  const artificer = page.getByRole("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" });
  await artificer.click();
  await expect(artificer).not.toBeChecked();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  expect((await download).suggestedFilename()).toBe("duplicate-external-b.orcbrew");

  const empty = await (await browser.newContext()).newPage();
  await empty.goto("/import");
  await empty
    .getByLabel("Load homebrew file")
    .setInputFiles({ name: "duplicate-external-b.orcbrew", mimeType: "application/edn", buffer: readFileSync(await (await download).path()) });
  // The file marks the item with the old app's off flag, so it stays off. The log names the subclasses of the class that is off.
  const log = empty.getByRole("region", { name: "Import log" });
  await expect(log).toContainText("Import successful");
  await expect(log).toContainText("Alchemist in duplicate-external-b: artificer");
  await empty.goto("/content/pack/duplicate-external-b");
  await expect(empty.getByRole("checkbox", { name: "Artificer (Alternate) (duplicate-external-b)" })).not.toBeChecked();
});

const fixturesDir = join(import.meta.dirname, "../../../fixtures");
const readJson = (file: string) => JSON.parse(readFileSync(join(fixturesDir, file), "utf8"));
const ABILITY_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

// ORC-54: a character whose content is all in its pack opens its sheet, which shows the oracle's values.
test("a homebrew golden character, imported after its pack, shows its expected.json values", async ({ page }) => {
  const built = readJson("characters/ironwrought-artificer-3.expected.json");
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "duplicate-external-b.orcbrew"));
  await expect(page.getByRole("listitem", { name: "duplicate-external-b" })).toBeVisible();
  await page.getByLabel("Import character file").setInputFiles(join(fixturesDir, "characters/ironwrought-artificer-3.strict.json"));

  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
  await expect(page.getByRole("heading", { level: 1, name: built["character-name"] })).toBeVisible();
  const hp = built["max-hit-points"];
  await expect(page.getByRole("button", { name: `Hit points, ${hp} of ${hp}` })).toHaveText(`${hp} / ${hp}`);
  await expect(page.getByLabel("Proficiency Bonus")).toHaveText(bonusStr(built["proficiency-bonus"]));
  await expect(page.getByLabel("Passive Perception")).toHaveText(String(built["passive-perception"]));
  for (const ability of ["str", "dex", "con", "int", "wis", "cha"] as const) {
    const key = `orcpub.dnd.e5.character/${ability}`;
    // The ability box is a button that names what it does; the score and the modifier describe it (ORC-324).
    await expect(page.getByRole("button", { name: `${ABILITY_NAMES[ability]}: highlight the save and skills` })).toHaveAccessibleDescription(
      `${built.abilities[key]} ${bonusStr(built["ability-bonuses"][key])}`,
    );
  }
  const worn = built["armor-class-with-armor"].find((o: { armor: string | null }) => o.armor === built["worn-armor"]);
  await expect(page.getByRole("button", { name: `Armor class, ${worn.ac}`, exact: true })).toBeVisible();
});

test("Export everything writes the packs, and its bundle restores them and the characters in an empty browser", async ({ page, browser }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "warlock-test-content.orcbrew"));
  await expect(page.getByRole("listitem", { name: "warlock-test-content" })).toBeVisible();
  await page.goto("/content");
  const enabled = packEnabled(page, "warlock-test-content");
  await enabled.click();
  await expect(enabled).not.toBeChecked();
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(fixturesDir, "characters/fighter-1.strict.json"));
  await expect(page).toHaveURL(/\/sheet\//);
  await page.goto("/characters");

  const downloads: Download[] = [];
  page.on("download", (d) => downloads.push(d));
  await page.getByRole("button", { name: "Export all characters and homebrew" }).click();
  await expect.poll(() => downloads.map((d) => d.suggestedFilename()).sort()).toEqual(["all-content.orcbrew", "dmv-export.json"]);
  const bundlePath = await downloads.find((d) => d.suggestedFilename() === "dmv-export.json")!.path();
  const orcbrewPath = await downloads.find((d) => d.suggestedFilename() === "all-content.orcbrew")!.path();

  const empty = await (await browser.newContext()).newPage();
  await empty.goto("/import");
  await empty.getByLabel("Import dmv-export.json").setInputFiles({ name: "dmv-export.json", mimeType: "application/json", buffer: readFileSync(bundlePath) });
  await expect(empty.getByText("Loaded 1 homebrew pack")).toBeVisible();
  const imported = empty.getByRole("region", { name: "Imported characters" });
  await expect(imported.getByRole("button", { name: "Brannor Ironfist", exact: true })).toBeVisible();
  await expect(empty.getByRole("listitem", { name: "warlock-test-content" })).toContainText("(disabled)");

  // The .orcbrew file is the old app's all-content export: it loads as a pack file.
  const other = await (await browser.newContext()).newPage();
  await other.goto("/import");
  await other.getByLabel("Load homebrew file").setInputFiles({ name: "all-content.orcbrew", mimeType: "application/edn", buffer: readFileSync(orcbrewPath) });
  await expect(other.getByRole("listitem", { name: "warlock-test-content" })).toBeVisible();
});

// ORC-70: the conflict step stores nothing until each conflict has a choice.
test("a pack with key conflicts loads after Rename all and Apply", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "duplicate-external-a.orcbrew"));
  await expect(page.getByRole("listitem", { name: "duplicate-external-a" })).toBeVisible();
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "duplicate-external-b.orcbrew"));

  const conflicts = page.getByRole("region", { name: "Resolve key conflicts" });
  await expect(conflicts.getByRole("group")).toHaveCount(4);
  await expect(page.getByRole("listitem", { name: "duplicate-external-b" })).toHaveCount(0);
  const note = page.getByRole("note").filter({ hasText: "Choose for each conflict" });
  await expect(note).toHaveText("Choose for each conflict (0 of 4) before import.");
  await expectNoteClearOfContent(note);
  await conflicts.getByRole("button", { name: "Rename all" }).click();
  await expect(note).toHaveCount(0);
  await conflicts.getByRole("button", { name: "Apply and import" }).click();

  await expect(page.getByRole("listitem", { name: "duplicate-external-b" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Import log" })).toContainText("Key renames (4)");
});

// ORC-74: a spell made in the spell form is in a new wizard's spell picker.
test("a spell made on My Content is a choice in a new wizard's spells", async ({ page }) => {
  await page.goto("/content");
  await page.getByRole("button", { name: "New content" }).click();
  await page.getByRole("menuitem", { name: "Spell", exact: true }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Fire Pop");
  await pickOption(page.getByRole("combobox", { name: "Level" }), "1st");
  // A new spell is on no class list until the user picks one. A Save without one saves nothing (ORC-489).
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("group", { name: "Problems of the form" })).toHaveText("1 problem: Add at least one class. ");
  await pickFromPicker(page.getByRole("button", { name: "Add a class", exact: true }), "Wizard");
  // The bar with Save stays at the foot of the window while the form is longer than the window (ORC-489).
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const bar = await page.locator("[data-form-bar]").boundingBox();
  expect(Math.round(bar!.y + bar!.height)).toBe(500);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/content$/);
  // My Content says what the save did.
  await expect(page.locator("[data-toast-status]")).toHaveText("Saved Fire Pop in Default Option Source.");
  await expect(page.getByRole("row", { name: /^Default Option Source/ })).toContainText("1 spell");

  await newCharacter(page);
  const builder = page.getByRole("region", { name: "Builder" });
  const steps = page.getByRole("navigation", { name: "Steps" });
  await addFirstClass(page, "Wizard");
  await steps.getByRole("button", { name: /^Spells/ }).click();
  // The spell is an option of the "Add spells" popup of the selection (ORC-357).
  await builder.getByRole("button", { name: "Add spells: Wizard Spells Known" }).click();
  await expect(page.getByRole("dialog", { name: "Wizard Spells Known" }).getByRole("checkbox", { name: "Chosen: Fire Pop" })).toBeVisible();
});

test("a magic item made on My Content is listed there, and Edit opens it", async ({ page }) => {
  await page.goto("/content");
  await page.getByRole("button", { name: "New content" }).click();
  await page.getByRole("menuitem", { name: "Magic item", exact: true }).click();
  await expect(page.getByLabel("Pack to save in")).toHaveCount(0);
  await page.getByRole("textbox", { name: "Name" }).fill("Hawk Eye Circlet");
  await pickFromPicker(page.getByRole("button", { name: "Add a modifier" }), "Ability scores");
  await pickOption(page.getByRole("combobox", { name: "WIS change" }), "Increases by");
  await page.getByRole("textbox", { name: "WIS value" }).fill("2");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/content$/);
  const items = page.getByRole("region", { name: "Magic items" });
  await expect(items.getByRole("checkbox", { name: "Hawk Eye Circlet", exact: true })).toBeChecked();

  await items.getByRole("link", { name: "Edit Hawk Eye Circlet" }).click();
  await expect(page).toHaveURL(/\/content\/edit\/magicItem\/hawk-eye-circlet$/);
  await expect(page.getByRole("textbox", { name: "WIS value" })).toHaveValue("2");
});
