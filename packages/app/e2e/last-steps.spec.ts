// The Feats, Spells, Equipment and Description steps in the new frame, in a browser (ORC-352,
// docs/design/character-builder.md "The Feats step", "The Spells and Equipment steps", "The Description step" and "No
// layout shift"): a pick does not move a spell selection (in the "Add spells" popup, ORC-357) or a starting equipment
// selection, the feat section names its source, the Inventory part fits a 390px page (ORC-565), and Alignment is the
// first field of the Description step.
import { join } from "node:path";
import { pickOption } from "@orc-alchemy/ui/testing/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  addFirstClass,
  addItems,
  addSpells,
  builder,
  inventoryPart,
  itemPanel,
  newCharacter,
  openFixture,
  openStep,
  pickIn,
  section,
  showItem,
  stepButton,
} from "./builder-helpers.ts";

/** The boxes of the locators, for a test that compares them before and after a change. */
const boxes = (locators: Locator[]) => Promise.all(locators.map(async (locator) => (await locator.boundingBox())!));

/** The parts of the Spells step of a new wizard 1 that a pick must not move (ORC-357). */
const spellParts = (page: Page) => {
  const cantrips = section(page, "Wizard Cantrips Known");
  const spells = section(page, "Wizard Spells Known");
  return [
    cantrips,
    cantrips.getByRole("heading").first(),
    cantrips.getByRole("button", { name: "Add spells: Wizard Cantrips Known" }),
    spells,
    spells.getByRole("heading").first(),
    spells.getByRole("button", { name: "Add spells: Wizard Spells Known" }),
  ];
};

test("orc-357 a new wizard adds a cantrip and a 1st-level spell in the popups, and nothing on the step moves", async ({ page }) => {
  await newCharacter(page);
  await addFirstClass(page, "Wizard");
  await openStep(page, "Spells");
  const cantrips = section(page, "Wizard Cantrips Known");
  const heading = cantrips.getByRole("heading").first();
  await expect(heading).toHaveAccessibleName("Wizard Cantrips Known, Choose 3");
  const before = await boxes(spellParts(page));

  // The popup: the heading and the count, the list, the box of a row and the spell view.
  const add = cantrips.getByRole("button", { name: "Add spells: Wizard Cantrips Known" });
  await add.click();
  const popup = page.getByRole("dialog", { name: "Wizard Cantrips Known" });
  const title = popup.getByRole("heading", { level: 2 });
  await expect(title).toHaveAccessibleName("Wizard Cantrips Known, Choose 3");
  // The first row has the focus, and the spell view shows its spell.
  await expect(popup.getByRole("button", { name: "Acid Splash, not chosen" })).toBeFocused();
  await expect(popup.getByRole("region", { name: "Acid Splash" })).toBeVisible();
  const rows = [popup.getByRole("button", { name: /^Fire Bolt/ }), popup.getByRole("button", { name: /^Light/ }), title];
  const rowsBefore = await boxes(rows);
  await popup.getByRole("checkbox", { name: "Chosen: Fire Bolt" }).click();
  await expect(title).toHaveAccessibleName("Wizard Cantrips Known, Choose 2");
  // A pick moves nothing in the popup either.
  expect(await boxes(rows)).toEqual(rowsBefore);
  // Escape closes the popup, and the focus goes back to the button.
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await expect(add).toBeFocused();
  await expect(heading).toHaveAccessibleName("Wizard Cantrips Known, Choose 2");
  await expect(cantrips.getByRole("list", { name: "Chosen: Wizard Cantrips Known" })).toHaveText("Fire Bolt");
  expect(await boxes(spellParts(page))).toEqual(before);

  await addSpells(page, "Wizard Spells Known", ["Magic Missile"]);
  await expect(section(page, "Wizard Spells Known").getByRole("list", { name: "Chosen: Wizard Spells Known" })).toHaveText("Magic Missile");
  // 2 cantrips and 5 spells left to pick, and 1 spell to prepare (ORC-504).
  await expect(stepButton(page, "Spells")).toHaveAccessibleName("Spells, choose 8");
  expect(await boxes(spellParts(page))).toEqual(before);
  // At the maximum, the other boxes are disabled, with the reason.
  await addSpells(page, "Wizard Cantrips Known", ["Acid Splash", "Light"]);
  await expect(heading).toHaveAccessibleName("Wizard Cantrips Known, Done");
  expect(await boxes(spellParts(page))).toEqual(before);
  // A name opens the popup at its spell.
  await cantrips.getByRole("button", { name: "Light", exact: true }).click();
  await expect(popup.getByRole("button", { name: /^Light, chosen/ })).toBeFocused();
  await expect(popup.getByRole("checkbox", { name: "Chosen: Mending" })).toBeDisabled();
  await expect(popup.getByRole("checkbox", { name: "Chosen: Mending" })).toHaveAccessibleDescription("Remove a spell first.");
  await popup.getByRole("button", { name: "Done" }).click();
  await expect(cantrips.getByRole("button", { name: "Light", exact: true })).toBeFocused();
});

/** Opens the warlock 20 of the e2e tests, which has SRD content only, on the Spells step. */
async function openWarlock(page: Page) {
  await page.goto("/import");
  await page.getByLabel("Import character file").setInputFiles(join(import.meta.dirname, "warlock-20.strict.json"));
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await openStep(page, "Spells");
}

test("orc-594 a removed invocation does not move the button below the names, and the spell selections of a warlock 20 have the popup", async ({ page }) => {
  await openWarlock(page);
  const invocations = section(page, "Eldritch Invocations");
  await expect(invocations.getByRole("heading").first()).toHaveAccessibleName("Eldritch Invocations, Done");
  await expect(invocations.getByRole("button", { name: /^Add spells/ })).toHaveCount(0);
  const names = invocations.getByRole("list", { name: "Chosen: Eldritch Invocations" });
  await expect(names.getByRole("listitem")).toHaveCount(8);
  const add = invocations.getByRole("button", { name: "Add invocations: Eldritch Invocations" });
  // The place of the button below the heading, because a click can scroll the page.
  const place = async () => {
    const [heading, button] = await boxes([invocations.getByRole("heading").first(), add]);
    return button.y - heading.y;
  };
  const before = await place();
  await add.click();
  const dialog = page.getByRole("dialog", { name: "Eldritch Invocations" });
  await dialog.getByRole("button", { name: "Beast Speech", exact: true }).click();
  await dialog.getByRole("button", { name: "Remove Beast Speech" }).click();
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(names.getByRole("listitem")).toHaveCount(7);
  expect(await place()).toBeCloseTo(before);
  await expect(section(page, "Warlock Cantrips Known").getByRole("button", { name: "Add spells: Warlock Cantrips Known" })).toBeVisible();
});

for (const width of [1280, 390])
  test(`orc-357 the picks of a selection with levels show as a comma separated list for each level, and a pick moves nothing, ${width}px`, async ({ page }) => {
    // Twelve picks in the warlock 20 take about 30 s.
    test.slow();
    await page.setViewportSize({ width, height: 900 });
    await openWarlock(page);
    const known = section(page, "Warlock Spells Known");
    const list = known.getByRole("list", { name: "Chosen: Warlock Spells Known" });
    const level = (heading: string) => list.getByRole("listitem").filter({ hasText: new RegExp(`^${heading}`) });
    // A line group for each level, with its label in front of its names. The commas are not in the accessibility tree.
    await expect(level("3rd level")).toHaveText("3rd levelCounterspell, Fear, Gaseous Form, Hypnotic Pattern, Remove Curse, Vampiric Touch");
    expect(await level("3rd level").ariaSnapshot()).not.toContain(",");
    const parts = [known, known.getByRole("heading").first(), known.getByRole("button", { name: "Add spells: Warlock Spells Known" })];
    const before = await boxes(parts);
    // Remove all the picks of the 3rd level, then add them again: nothing moves.
    const third = ["Counterspell", "Fear", "Gaseous Form", "Hypnotic Pattern", "Remove Curse", "Vampiric Touch"];
    await addSpells(page, "Warlock Spells Known", third);
    await expect(level("3rd level")).toHaveCount(0);
    expect(await boxes(parts)).toEqual(before);
    await addSpells(page, "Warlock Spells Known", third);
    await expect(known.getByRole("heading").first()).toHaveAccessibleName("Warlock Spells Known, Done");
    expect(await boxes(parts)).toEqual(before);
  });

test("a pick in a starting equipment selection does not move it, its cards or the selection below it", async ({ page }) => {
  await newCharacter(page);
  await addFirstClass(page, "Fighter");
  await openStep(page, "Equipment");
  const armor = section(page, "Armor,");
  const heading = armor.getByRole("heading").first();
  const card = (name: string) => armor.getByRole("button", { name, exact: true });
  await expect(heading).toHaveAccessibleName("Armor, Choose 1");
  const parts = [armor, heading, card("Chain Mail"), card("Leather Armor, Longbow, 20 Arrows"), section(page, "Equipment Pack,")];
  const before = await boxes(parts);
  await card("Chain Mail").click();
  await expect(heading).toHaveAccessibleName("Armor, Done");
  await expect(card("Chain Mail")).toHaveAttribute("aria-pressed", "true");
  expect(await boxes(parts)).toEqual(before);
  // A pick in the place of the first one moves nothing either.
  await card("Leather Armor, Longbow, 20 Arrows").click();
  await expect(card("Chain Mail")).toHaveAttribute("aria-pressed", "false");
  expect(await boxes(parts)).toEqual(before);
});

test("orc-565 a Mace with quantity 2: Warhammer asks; Cancel keeps the Mace, Change drops its quantity, and the mark Removed moves no card", async ({
  page,
}) => {
  await newCharacter(page);
  await addFirstClass(page, "Cleric");
  // A cleric can start with a Warhammer only with its proficiency, which a dwarf has.
  await openStep(page, "Race");
  await pickIn(section(page, "Race"), "Dwarf");
  await openStep(page, "Equipment");
  const weapon = section(page, "Cleric Weapon,");
  const card = (name: string) => weapon.getByRole("button", { name, exact: true });
  await card("Mace").click();
  await showItem(page, "Mace");
  const quantity = itemPanel(page).getByRole("textbox", { name: "Quantity" });
  await quantity.fill("2");
  await quantity.press("Enter");

  await card("Warhammer").click();
  const question = page.getByRole("alertdialog", { name: "Change Weapon to Warhammer?" });
  await expect(question.getByText("These changes will be lost:")).toBeVisible();
  await expect(question.getByRole("term")).toHaveText(["Mace"]);
  await expect(question.getByRole("definition")).toHaveText(["Quantity 2"]);
  await expect(question.getByRole("button", { name: "Cancel" })).toBeFocused();
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(card("Mace")).toHaveAttribute("aria-pressed", "true");
  await expect(card("Warhammer")).toBeFocused();
  await expect(quantity).toHaveValue("2");

  await card("Warhammer").click();
  await question.getByRole("button", { name: "Change" }).click();
  await expect(card("Warhammer")).toHaveAttribute("aria-pressed", "true");
  await expect(card("Warhammer")).toBeFocused();
  // The Warhammer has no change, so the Mace comes back with no question.
  await card("Mace").click();
  await expect(card("Mace")).toHaveAttribute("aria-pressed", "true");
  await showItem(page, "Mace");
  await expect(quantity).toHaveValue("1");

  const parts = [weapon, card("Mace"), card("Warhammer"), card("None"), section(page, "Equipment Pack,")];
  // In the page, not in the window: the click on Remove can scroll the page.
  const places = async () => {
    const scrolled = await page.evaluate(() => window.scrollY);
    return (await boxes(parts)).map((box) => ({ ...box, y: box.y + scrolled }));
  };
  const before = await places();
  await itemPanel(page).getByRole("button", { name: "Remove", exact: true }).click();
  await expect(card("Mace")).toHaveAccessibleDescription("Removed");
  expect(await places()).toEqual(before);
});

test("the Equipment step opens with the first item of the Inventory part, and takes no focus and no scroll (ORC-565)", async ({ page }) => {
  await openFixture(page, "fighter-20", "Equipment");
  const part = inventoryPart(page);
  await expect(itemPanel(page).getByRole("heading", { level: 4 }).first()).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(stepButton(page, "Equipment")).toBeFocused();
  // The part has the height of the popup: the window less its margins.
  const frame = (await part.locator("[data-inventory-frame]").boundingBox())!;
  expect(Math.round(frame.height)).toBe(page.viewportSize()!.height - 32);
  // The list and the panel scroll in the frame; the switch is under it.
  const toggle = (await part.getByRole("checkbox", { name: "Variant encumbrance" }).boundingBox())!;
  expect(toggle.y).toBeGreaterThanOrEqual(frame.y + frame.height);
});

test("at 390px the list and the item of the Inventory part are two views, with no page scroll to the side (ORC-565)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFixture(page, "fighter-20", "Equipment");
  const part = inventoryPart(page);
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth);
  // The step opens with the list.
  await expect(part.locator('[data-pane="list"]')).toBeVisible();
  await expect(itemPanel(page)).toBeHidden();
  expect(await sideways()).toBeLessThanOrEqual(390);
  await addItems(page, "Staff of Fire");
  await showItem(page, "Staff of Fire");
  await expect(part.locator('[data-pane="list"]')).toBeHidden();
  // The count shows, with the link to change it, and nothing spends a use.
  await expect(itemPanel(page).getByRole("group", { name: "Charges" })).toBeVisible();
  await expect(itemPanel(page).getByRole("button")).toHaveText(["Back to the list", "Change interactivity", "Remove"]);
  expect(await sideways()).toBeLessThanOrEqual(390);
  await part.getByRole("button", { name: "Back to the list" }).click();
  await expect(part.locator('[data-pane="list"]')).toBeVisible();
});

test("at 660px, with the list and the item side by side, the controls of the Inventory part are 40px high or more", async ({ page }) => {
  await page.setViewportSize({ width: 660, height: 900 });
  await openFixture(page, "fighter-20", "Equipment");
  const part = inventoryPart(page);
  await expect(itemPanel(page)).toBeVisible();
  const controls = [
    part.getByRole("button", { name: "Add item" }),
    part.getByRole("textbox", { name: "Search items" }),
    part.locator("[data-item-row]").first(),
    itemPanel(page).getByRole("textbox", { name: "Quantity" }),
    itemPanel(page).getByRole("button", { name: "Remove", exact: true }),
    part.locator("label", { hasText: "Variant encumbrance" }),
  ];
  for (const control of controls) expect((await control.boundingBox())!.height, String(control)).toBeGreaterThanOrEqual(40);
});

test("the size and the switch are in the saved character, and change the capacity and the mark (ORC-565)", async ({ page }) => {
  await openFixture(page, "fighter-20", "Race");
  const size = builder(page).getByRole("combobox", { name: "Size you count as for carrying capacity" });
  await expect(size).toHaveText("Medium");
  await pickOption(size, "Large");
  await openStep(page, "Equipment");
  const weight = inventoryPart(page).getByRole("button", { name: /^Weight/ });
  await expect(weight).toContainText("/ 600 lb.");
  await addItems(page, "Plate");
  await showItem(page, "Plate");
  const quantity = itemPanel(page).getByRole("textbox", { name: "Quantity" });
  await quantity.fill("4");
  await quantity.press("Enter");
  await expect(weight).not.toContainText("Encumbered");
  await inventoryPart(page).getByRole("checkbox", { name: "Variant encumbrance" }).check();
  await expect(weight).toContainText("Encumbered");
  await page.reload();
  await expect(weight).toContainText("Encumbered");
  await expect(weight).toContainText("/ 600 lb.");
  await expect(inventoryPart(page).getByRole("checkbox", { name: "Variant encumbrance" })).toBeChecked();
  await openStep(page, "Race");
  await expect(size).toHaveText("Large");
});

test("the feat section names its source, with its mark, and each feat is a block below it with Customize (ORC-435)", async ({ page }) => {
  await openFixture(page, "fighter-20", "Feats");
  const feats = section(page, "Feats: Fighter");
  const heading = feats.getByRole("heading").first();
  await expect(heading).toHaveAccessibleName("Feats: Fighter, Done");
  const customize = feats.getByRole("button", { name: "Customize Grappler" });
  await expect(customize).toBeVisible();
  const top = (await heading.boundingBox())!;
  const button = (await customize.boundingBox())!;
  expect(button.y).toBeGreaterThanOrEqual(top.y + top.height);
  // Each feat is picked, so the list with a detail panel does not show.
  await expect(feats.locator(".ui-list-panel")).toHaveCount(0);
});

test("Alignment is the first field of the Description step, an optional select with no mark; a pick writes it, and moves nothing (ORC-488)", async ({
  page,
}) => {
  await newCharacter(page);
  await openStep(page, "Description");
  const alignment = builder(page).getByRole("combobox", { name: /^Alignment/ });
  await expect(alignment).toHaveAccessibleName("Alignment");
  const before = await boxes([alignment, builder(page).getByLabel("Player Name")]);
  await pickOption(alignment, "Neutral Good");
  await expect(alignment).toHaveText("Neutral Good");
  await expect(alignment).toHaveAccessibleName("Alignment");
  await expect(stepButton(page, "Description")).toHaveAccessibleName("Description");
  expect(await boxes([alignment, builder(page).getByLabel("Player Name")])).toEqual(before);
  // The Background step no longer shows Alignment.
  await openStep(page, "Background");
  await expect(builder(page).getByText("Alignment")).toHaveCount(0);
});

test("orc-357 on a 390px page, the popup fills the screen with two views, and a pick moves nothing on the step", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await newCharacter(page);
  await addFirstClass(page, "Wizard");
  await openStep(page, "Spells");
  const before = await boxes(spellParts(page));
  await section(page, "Wizard Cantrips Known").getByRole("button", { name: "Add spells: Wizard Cantrips Known" }).click();
  const popup = page.getByRole("dialog", { name: "Wizard Cantrips Known" });
  // The list and the spell view are two views: a tap on a row shows the spell view, with "Back to the list".
  await expect(popup.locator('[data-pane="spell"]')).toBeHidden();
  await popup.getByRole("button", { name: /^Fire Bolt/ }).click();
  await expect(popup.getByRole("button", { name: "Back to the list" })).toBeFocused();
  await popup.getByRole("region", { name: "Fire Bolt" }).getByRole("checkbox", { name: "Chosen" }).click();
  await expect(popup.getByRole("heading", { level: 2 })).toHaveAccessibleName("Wizard Cantrips Known, Choose 2");
  await popup.getByRole("button", { name: "Back to the list" }).click();
  await expect(popup.getByRole("button", { name: /^Fire Bolt, chosen/ })).toBeFocused();
  for (const name of ["Prestidigitation", "Acid Splash"]) await popup.getByRole("checkbox", { name: `Chosen: ${name}` }).click();
  // The popup fits in the page.
  expect((await popup.boundingBox())!.width).toBeLessThanOrEqual(390);
  await popup.getByRole("button", { name: "Done" }).click();
  await expect(section(page, "Wizard Cantrips Known").getByRole("heading").first()).toHaveAccessibleName("Wizard Cantrips Known, Done");
  expect(await boxes(spellParts(page))).toEqual(before);
  await addSpells(page, "Wizard Spells Known", ["Magic Missile", "Shield"]);
  expect(await boxes(spellParts(page))).toEqual(before);
});

/** The one-line text fields of the Description step, in their order. */
const ONE_LINE = ["Player Name", "Age", "Sex", "Height", "Weight", "Hair Color", "Eye Color", "Skin Color"];

/** The count of the columns of the one-line fields of the Description step, and true when a field goes past the step. */
async function descriptionColumns(page: Page) {
  const step = (await builder(page).boundingBox())!;
  const fields = await boxes(ONE_LINE.map((label) => builder(page).getByLabel(label, { exact: true })));
  return { columns: new Set(fields.map((b) => Math.round(b.x))).size, overflow: fields.some((b) => b.x + b.width > step.x + step.width + 0.5) };
}

test("the one-line fields of the Description step are three in a row on a wide step and one on a narrow step, with no overflow", async ({ page }) => {
  for (const [width, columns] of [
    [1280, 3],
    [1800, 3],
    [730, 1],
    [390, 1],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    if (width === 1280) {
      await newCharacter(page);
      await openStep(page, "Description");
    }
    await expect(builder(page).getByLabel("Player Name")).toBeVisible();
    expect(await descriptionColumns(page), `${width}px`).toEqual({ columns, overflow: false });
  }
});
