import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openWithValues, storedPlay } from "./play-helpers.ts";

const charactersDir = join(import.meta.dirname, "../../../fixtures/characters");
const readFixture = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));
const magicItemsDir = join(import.meta.dirname, "../../../fixtures/magic-items");
const orcbrewDir = join(import.meta.dirname, "../../../fixtures/orcbrew");

const srdGolden = readdirSync(charactersDir)
  .filter((file) => file.endsWith(".meta.json"))
  .map((file) => file.slice(0, -".meta.json".length))
  .filter((name) => readFixture(`${name}.meta.json`).orcbrew.length === 0);

/**
 * Imports a golden and opens its sheet. A golden with custom magic items goes
 * in a dmv-export bundle with its meta's items file, as the exporter
 * bookmarklet writes it, so the items load before the character.
 */
async function importGolden(page: Page, name: string) {
  const itemsFile: string | undefined = readFixture(`${name}.meta.json`).magicItems;
  await page.goto("/import");
  if (itemsFile === undefined) {
    await page.getByLabel("Import character file").setInputFiles(join(charactersDir, `${name}.strict.json`));
    return;
  }
  const bundle = {
    format: "dmv-export",
    version: 1,
    characters: [readFixture(`${name}.strict.json`)],
    magicItems: [readFileSync(join(magicItemsDir, itemsFile), "utf8")],
  };
  await page
    .getByLabel("Import dmv-export.json")
    .setInputFiles({ name: "dmv-export.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(bundle)) });
  await page.getByRole("button", { name: readFixture(`${name}.expected.json`)["character-name"], exact: true }).click();
}

/**
 * The column bottoms of fighter-1 are nearest with the Equipment list in one column and the two movable parts under the
 * right column, and those of fighter-3-wizard-2 with the list in two columns and no part moved.
 */
for (const { file, name, armorClass, hitPoints, columns, side } of [
  { file: "fighter-1", name: "Brannor Ironfist", armorClass: 19, hitPoints: 12, columns: 1, side: "right" },
  { file: "fighter-3-wizard-2", name: "Corvin Half-Elven", armorClass: 19, hitPoints: 40, columns: 2, side: "left" },
]) {
  test(`importing ${file} opens its sheet, and at 1440px its two columns end near the same height (ORC-498)`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/import");
    await page.getByLabel("Import character file").setInputFiles(join(charactersDir, `${file}.strict.json`));

    await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("button", { name: `Armor class, ${armorClass}`, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `Hit points, ${hitPoints} of ${hitPoints}` })).toHaveText(`${hitPoints} / ${hitPoints}`);

    await expect(page.locator("[data-equipment-list]")).toHaveAttribute("data-equipment-list", `${columns}`);
    const equipment = page.getByRole("group", { name: "Equipment", exact: true });
    // The lines render again when the items of the Inventory load, and a line that is gone has its left edge at 0.
    await expect(equipment.getByRole("button", { name: "Inventory", exact: true })).toBeVisible();
    const lineLefts = await equipment.locator("li").evaluateAll((lines) => new Set(lines.map((line) => Math.round(line.getBoundingClientRect().left))).size);
    expect(lineLefts).toBe(columns);
    const column = (name: string) =>
      page.getByRole("group", { name, exact: true }).evaluate((group) => group.closest("[data-sheet-column]")?.getAttribute("data-sheet-column"));
    expect(await column("AC by armor")).toBe(side);
    expect(await column("Other proficiencies & languages")).toBe(side);
    // The column bottoms are nearer than the height of the tallest movable part.
    const bottoms = await page.evaluate(() => [...document.querySelectorAll("[data-sheet-column]")].map((element) => element.getBoundingClientRect().bottom));
    const movable = await Promise.all(
      ["Other proficiencies & languages", "AC by armor"].map(async (name) => (await page.getByRole("group", { name, exact: true }).boundingBox())!.height),
    );
    expect(Math.abs(bottoms[0]! - bottoms[1]!)).toBeLessThan(Math.max(...movable));
  });
}

test("an imported character survives reload", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "fighter-1.strict.json"));
  await expect(page.getByRole("heading", { level: 1, name: "Brannor Ironfist" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Brannor Ironfist" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Armor class, 19", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

for (const name of srdGolden) {
  test(`${name} renders its expected name, AC and HP`, async ({ page }) => {
    const built = readFixture(`${name}.expected.json`);
    const worn = built["armor-class-with-armor"].find(
      (o: { armor: string | null; shield: string | null }) => o.armor === built["worn-armor"] && o.shield === built["wielded-shield"],
    );

    await importGolden(page, name);

    await expect(page.getByRole("heading", { level: 1, name: built["character-name"] })).toBeVisible();
    await expect(page.getByRole("button", { name: `Armor class, ${worn.ac}`, exact: true })).toBeVisible();
    const hp = built["max-hit-points"];
    // The sheet shows the lower of the stored hit points and the maximum (ORC-119).
    const current = Math.min(built["current-hit-points"] ?? hp, hp);
    await expect(page.getByRole("button", { name: `Hit points, ${current} of ${hp}` })).toHaveText(`${current} / ${hp}`);
    // ORC-498: at the desktop width the spells make the right column of wizard-20 taller, so no part moves, and the
    // balance keeps the Equipment list in one column, which makes the left column longer.
    if (name === "wizard-20") {
      const left = page.locator('[data-sheet-column="left"]');
      for (const part of ["Other proficiencies & languages", "AC by armor"]) {
        await expect(left.getByRole("group", { name: part, exact: true })).toBeVisible();
      }
      await expect(page.locator("[data-equipment-list]")).toHaveAttribute("data-equipment-list", "1");
    }
  });
}

test("a bundle's custom magic items load, and the sheet shows the ones the character equips", async ({ page }) => {
  await importGolden(page, "fighter-5-custom-magic-items");

  await expect(page.getByRole("heading", { level: 1, name: "Durga Anvilmar" })).toBeVisible();
  await expect(page.getByRole("list", { name: /^Missing choices/ })).toHaveCount(0);
  // Emberbrand adds 1 to hit and 2 damage, and fire resistance. The names and the dice are from the sheet content (ORC-105).
  await expect(
    page.getByRole("table", { name: "Weapon attacks" }).getByRole("row", { name: "Emberbrand, Longsword +8 1d8+8 Slashing (1d10+8 two-handed)" }),
  ).toBeVisible();
  await expect(page.getByRole("table", { name: "Armor class options" }).getByRole("row", { name: "Warden's Plate 20" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "Fire" })).toBeVisible();
});

test("wizard-1 lists its prepared spells, and its High Elf cantrip on one line", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "wizard-1.strict.json"));

  const spells = page.getByRole("table", { name: "Spells by level" });
  await expect(spells.getByRole("columnheader", { name: "Prepared spells" })).toBeVisible();
  await expect(spells.getByRole("row", { name: /^1st / }).getByRole("listitem")).toHaveText(["Alarm", "Burning Hands", "Charm Person", "Color Spray"]);
  // A race with only a cantrip has no boxes and no tags (ORC-176).
  await expect(page.getByRole("listitem").filter({ hasText: "(High Elf, INT, DC 13, +5)" })).toHaveText("Minor Illusion (High Elf, INT, DC 13, +5)");
});

test("without IndexedDB, import still opens the sheet and a notice says nothing is saved", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: undefined }));
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "fighter-1.strict.json"));

  await expect(page.getByRole("heading", { level: 1, name: "Brannor Ironfist" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText(/kept only until you close this tab/);
});

test("a long name gets smaller and wraps to two lines, and the name box keeps its height", async ({ page }) => {
  const name = "Brannor Ironfist";
  const heading = page.getByRole("heading", { level: 1 });
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "fighter-1.strict.json"));
  await expect(heading).toHaveText(name);
  const short = await heading.evaluate((element) => ({ height: element.clientHeight, size: parseFloat(getComputedStyle(element).fontSize) }));

  const long = `${name} the Unbroken, Shield of the Northern Marches`;
  const file = readFileSync(join(charactersDir, "fighter-1.strict.json"), "utf8").replace(`"${name}"`, JSON.stringify(long));
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles({ name: "long.json", mimeType: "application/json", buffer: Buffer.from(file) });
  await expect(heading).toHaveText(long);
  const fitted = await heading.evaluate((element) => ({
    height: element.clientHeight,
    size: parseFloat(getComputedStyle(element).fontSize),
    wraps: getComputedStyle(element).whiteSpace === "normal",
    overflows: element.scrollWidth > element.clientWidth,
  }));
  expect(fitted.height).toBe(short.height);
  expect(fitted.size).toBeLessThan(short.size);
  expect(fitted.wraps).toBe(true);
  expect(fitted.overflows).toBe(false);
});

test("a long class truncates, and the proficiencies and AC by armor are in the left column under Equipment", async ({ page }) => {
  // The header columns size from their content (ORC-176), so the class is cut only on a narrower sheet.
  await page.setViewportSize({ width: 1024, height: 720 });
  await importGolden(page, "fighter-3-wizard-2");
  const classes = page.getByLabel("Class", { exact: true });
  await expect(classes).toHaveAttribute("title", "Fighter 3 (Champion) / Wizard 2 (School of Evocation)");
  expect(await classes.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);

  const box = (name: string) => page.getByRole("group", { name, exact: true }).boundingBox();
  const equipment = (await box("Equipment"))!;
  const proficiencies = (await box("Other proficiencies & languages"))!;
  const armor = (await box("AC by armor"))!;
  const attacks = (await box("Attacks"))!;
  expect(proficiencies.x).toBe(equipment.x);
  expect(proficiencies.y).toBeGreaterThan(equipment.y);
  expect(armor.y).toBeGreaterThan(proficiencies.y);
  expect(attacks.x).toBeGreaterThan(equipment.x);
});

/** The widths of the check: the desktop, the two columns at their narrowest, one column of tabs, and phones down to 320px. */
const WIDTHS = [1440, 1100, 1024, 1000, 964, 800, 390, 360, 344, 320];

// ORC-176: a Tiefling Warlock 20 from the level 20 audit, with a source tag on each spell. Its spell list made the
// page scroll sideways. ORC-669: the Attacks table of a Wizard 5, and the tab row of Features & traits of a character
// with four classes, did the same.
for (const file of [
  join(import.meta.dirname, "warlock-20.strict.json"),
  join(import.meta.dirname, "cleric-6-paladin-3-rogue-1-wizard-1.strict.json"),
  join(charactersDir, "wizard-5.strict.json"),
]) {
  test(`${basename(file, ".strict.json")} does not scroll sideways at any width from 320px`, async ({ page }) => {
    await openWithValues(page, file);
    const flags = page.getByRole("tablist", { name: "Sheet sections" }).getByRole("tab");
    const scrollWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      if (width >= 964) {
        await expect(flags).toHaveCount(0);
        await expect.poll(scrollWidth, `${width}px`).toBeLessThanOrEqual(width);
        continue;
      }
      await expect(flags.first()).toBeVisible();
      for (const tab of await flags.allTextContents()) {
        await page.getByRole("tab", { name: tab, exact: true }).click();
        await expect.poll(scrollWidth, `${tab} tab, ${width}px`).toBeLessThanOrEqual(width);
      }
    }
  });
}

test("the ability box and the notes of the attacks have their narrow form on a sheet under 840px (ORC-669)", async ({ page }) => {
  await openWithValues(page, join(charactersDir, "wizard-5.strict.json"));
  const note = page.getByText("(1d8−1 two-handed)", { exact: true });
  // A window of 1083px has a sheet of 839px.
  for (const [width, sheet, shown, hidden, display] of [
    [1083, 839, "Ability", "Spellcasting ability", "block"],
    [1084, 840, "Spellcasting ability", "Ability", "inline"],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => (await page.getByRole("article").boundingBox())!.width).toBe(sheet);
    await expect(page.getByText(shown, { exact: true })).toBeVisible();
    await expect(page.getByText(hidden, { exact: true })).toBeHidden();
    await expect(note).toHaveCSS("display", display);
  }
});

const SCALED_USES = "scaled-uses-fighter-6-barbarian-1";

/** Loads scaled-uses.orcbrew, then imports its golden character and opens the sheet. */
async function importScaledUses(page: Page) {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "scaled-uses.orcbrew"));
  await expect(page.getByRole("region", { name: "Import log" })).toBeVisible();
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, `${SCALED_USES}.strict.json`));
  await expect(page.getByRole("heading", { level: 1, name: readFixture(`${SCALED_USES}.expected.json`)["character-name"] })).toBeVisible();
}

/** The feature names under a heading of "Features & traits": each bubble's title, or a plain feature's bold name. */
const sectionNames = (page: Page, title: string) =>
  page.getByRole("heading", { level: 3, name: title, exact: true }).locator("..").locator(".ui-use-bubble-title, [data-closes] > b").allTextContents();

// ORC-203: the engine puts every pack feature in traits; the sheet sorts them by type.
test("scaled-uses shows its typed pack features in the Actions, Bonus Actions and Reactions sections", async ({ page }) => {
  await importScaledUses(page);
  expect(await sectionNames(page, "Actions")).toEqual(["Action Surge", "Crashing Wave", "Stormcaller", "Undertow"]);
  // Rage is a resource: it is in the section Resources, in place of its engine feature (ORC-469).
  expect(await sectionNames(page, "Resources")).toEqual(["Rage"]);
  expect(await sectionNames(page, "Bonus Actions")).toEqual(["Ebb and Flow", "Rolling Gait", "Second Wind", "Tide Step"]);
  expect(await sectionNames(page, "Reactions")).toEqual(["Brine Ward"]);
  expect(await sectionNames(page, "Features, Traits, and Feats")).toEqual([
    "Deep Lungs",
    "Defense",
    "Extra Attack",
    "Riptide",
    "Salt Sense",
    "Sea Legs",
    "Shelter of the Faithful",
    "Steady Footing",
    "Unarmored Defense",
  ]);
  await expect(page.getByRole("group", { name: "Crashing Wave" }).getByRole("button", { name: "Crashing Wave, 30 of 30 left" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Brine Ward" }).getByRole("slider", { name: "Brine Ward" })).toHaveAttribute("aria-valuetext", "0 of 1 spent");
  // Undertow resolves to -1 uses: no bubble.
  await expect(page.getByRole("group", { name: "Undertow" })).toHaveCount(0);
});

test("wizard-5: a click spends a slot and gives it back, the tap area is 28px, and the spent slots stay after a reload (ORC-282)", async ({ page }) => {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "wizard-5.strict.json"));
  const first = page.getByRole("slider", { name: "1st-level slots" });
  await expect(first).toHaveAttribute("aria-valuetext", "0 of 4 spent");
  const circles = first.locator(".ui-slot-circle");
  const box = (await circles.nth(0).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(28);
  expect(box.height).toBeGreaterThanOrEqual(28);
  // The tap areas touch and do not overlap.
  expect((await circles.nth(1).boundingBox())!.x).toBeGreaterThanOrEqual(box.x + box.width);

  // The light fill: the mouse on any empty circle fills the first empty one at 30%, and no other circle.
  const fill = (i: number) => circles.nth(i).evaluate((circle) => getComputedStyle(circle, "::before").backgroundColor);
  const none = "rgba(0, 0, 0, 0)";
  await circles.nth(3).hover();
  expect(await fill(0)).toMatch(/ \/ 0\.3\)$/);
  for (const i of [1, 2, 3]) expect(await fill(i)).toBe(none);
  await page.mouse.move(0, 0);
  expect(await fill(0)).toBe(none);

  await circles.nth(3).click();
  await circles.nth(2).click();
  await circles.nth(0).click();
  await expect(first).toHaveAttribute("aria-valuetext", "1 of 4 spent");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(first).toHaveAttribute("aria-valuetext", "2 of 4 spent");
  await expect(page.getByRole("status", { name: "Save status" })).toHaveText("Saved");

  // The sheet change saves at once; the reload then opens the stored record.
  await expect.poll(() => storedPlay(page)).toMatchObject({ slotsSpent: { regular: { 1: 2 }, pact: 0 } });
  await page.reload();
  await expect(page.getByRole("slider", { name: "1st-level slots" })).toHaveAttribute("aria-valuetext", "2 of 4 spent");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

/**
 * Loads the homebrew of warlock-10-drow, then imports it and opens its sheet. The Archfey patron and some spells
 * stay unresolved (its meta.json), so the import page lists the character.
 */
async function importWarlock10(page: Page) {
  await page.goto("/import");
  await page.getByLabel("Load homebrew file").setInputFiles(join(orcbrewDir, "warlock-test-content.orcbrew"));
  await expect(page.getByRole("region", { name: "Import log" })).toBeVisible();
  await page.getByLabel("Import character file").setInputFiles(join(charactersDir, "warlock-10-drow.strict.json"));
  await page.getByRole("button", { name: "Unnamed character", exact: true }).click();
  await expect(page).toHaveURL(/\/sheet\/[0-9a-f-]+$/);
}

test("warlock-10-drow: the 5th-level row has two diamonds with 28px tap areas, a click spends one, and it stays after a reload (ORC-283)", async ({ page }) => {
  await importWarlock10(page);
  const pact = page.getByRole("slider", { name: "Pact slots, 5th level" });
  await expect(pact).toHaveAttribute("aria-valuetext", "0 of 2 spent");
  await expect(page.getByRole("slider", { name: "5th-level slots" })).toHaveCount(0);
  const diamonds = pact.locator(".ui-slot-circle");
  await expect(diamonds).toHaveCount(2);
  // The tap area does not turn; the drawing does.
  const box = (await diamonds.nth(0).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(28);
  expect(box.height).toBeGreaterThanOrEqual(28);
  expect(await diamonds.nth(0).evaluate((d) => getComputedStyle(d).transform)).toBe("none");
  expect(await diamonds.nth(0).evaluate((d) => getComputedStyle(d, "::before").transform)).not.toBe("none");
  // The diamonds are in the row of their slot level. There is no "Pact" row.
  await expect(page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "5th", exact: true }) })).toContainText("Hold Monster");
  await expect(page.getByRole("rowheader", { name: "5th", exact: true }).locator("xpath=..").getByRole("slider")).toHaveCount(1);
  await expect(page.getByRole("rowheader", { name: "Pact", exact: true })).toHaveCount(0);

  await diamonds.nth(1).click();
  await expect(pact).toHaveAttribute("aria-valuetext", "1 of 2 spent");
  await expect(pact).toBeFocused();
  await expect.poll(() => storedPlay(page)).toMatchObject({ slotsSpent: { regular: {}, pact: 1 } });
  await page.reload();
  await expect(page.getByRole("slider", { name: "Pact slots, 5th level" })).toHaveAttribute("aria-valuetext", "1 of 2 spent");
});

for (const [theme, fire] of [
  ["light", "rgb(168, 64, 0)"],
  ["dark", "rgb(255, 159, 92)"],
] as const) {
  test(`in the ${theme} theme the damage type of Fire Bolt has its color, and the name and a physical type are ink (ORC-649)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await importGolden(page, "wizard-5");
    const attack = (name: string) => page.getByRole("table", { name: "Weapon and spell attacks" }).getByRole("row", { name: new RegExp(`^${name} `) });
    const fireBolt = attack("Fire Bolt");
    await expect(fireBolt.getByText("Fire", { exact: true })).toHaveCSS("color", fire);
    const ink = await page.locator("body").evaluate((body) => getComputedStyle(body).color);
    await expect(fireBolt.getByText("Fire Bolt", { exact: true })).toHaveCSS("color", ink);
    await expect(attack("Dagger").getByText(/Piercing/)).toHaveCSS("color", ink);
  });
}
