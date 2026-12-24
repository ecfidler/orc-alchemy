// The end-to-end pass through the Compendium (ORC-401, docs/design/compendium.md): the SRD with a public pack, a pack
// with items that have the keys of SRD items, a pack that is off, and a pack with missing fields. One test goes through
// each page at the desktop width, and one test opens each page at 390.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";

const orcbrewDir = join(import.meta.dirname, "../../../fixtures/orcbrew");

/** A pack whose feat and race have the keys of the SRD Grappler and the SRD Dwarf, with a pact boon. */
const TRICKS = `{:orcpub.dnd.e5/feats {:grappler {:key :grappler :name "Grappler" :option-pack "Tricks" :description "Hold on tight."}}
 :orcpub.dnd.e5/races {:dwarf {:key :dwarf :name "Dwarf" :option-pack "Tricks" :size :medium :speed 25}}
 :orcpub.dnd.e5/boons {:pact-of-the-tide {:key :pact-of-the-tide :name "Pact of the Tide" :option-pack "Tricks" :description "The sea answers you."}}}`;

/** The four homebrew magic items of the fixture, as a bundle of the app (ORC-567). */
const MAGIC_ITEMS = JSON.stringify({
  format: "dmv-export",
  version: 1,
  characters: [],
  magicItems: [readFileSync(join(import.meta.dirname, "../../../fixtures/magic-items/custom-items.edn"), "utf8")],
});

/**
 * Loads the public pack, the pack with missing fields, the Tricks pack, warlock-test-content and the homebrew magic
 * items, and turns warlock-test-content off in My Content.
 */
async function loadPacks(page: Page) {
  await page.goto("/import");
  const input = page.getByLabel("Load homebrew file");
  const log = page.getByRole("region", { name: "Import log" });
  for (const file of ["community-gmbinder-homebrew.orcbrew", "drift-07-missing-fields.orcbrew", "warlock-test-content.orcbrew"]) {
    await input.setInputFiles(join(orcbrewDir, file));
    await expect(log).toContainText(`Import log: ${file}`);
  }
  await input.setInputFiles({ name: "Tricks.orcbrew", mimeType: "text/plain", buffer: Buffer.from(TRICKS) });
  await expect(log).toContainText("Import log: Tricks.orcbrew");
  await page.getByLabel("Import dmv-export.json").setInputFiles({ name: "items.json", mimeType: "application/json", buffer: Buffer.from(MAGIC_ITEMS) });
  await expect(page.getByText("Loaded 4 magic items")).toBeVisible();
  await page.goto("/content");
  const off = page.getByRole("checkbox", { name: "warlock-test-content in characters" });
  await off.click();
  await expect(off).not.toBeChecked();
}

/** Opens the page of a pack from the packs table of My Content, and gives its items table. */
async function openPack(page: Page, pack: string) {
  await page.goto("/content");
  await page.getByRole("link", { name: pack, exact: true }).click();
  return page.getByRole("table", { name: `Entries of ${pack}` });
}

/** The page does not scroll sideways. */
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

/**
 * The rules of a table list: the Back button is a link, the count line is a live region, the table has column headings,
 * the first cell of each row is the row heading, and the headings that sort are buttons, with aria-sort on the sorted
 * one. The first order of the weapons and the armor is the order of the SRD table, which no heading shows (`sorted: 0`).
 */
async function checkTableList(page: Page, name: string, count: string, { back = "Back to Compendium", sorted = 1 } = {}) {
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("link", { name: back })).toBeVisible();
  await expect(page.locator("span[aria-live=polite]")).toHaveText(count);
  const table = page.getByRole("table", { name });
  await expect(table.getByRole("columnheader", { name: "Name" }).getByRole("button", { name: "Name" })).toBeVisible();
  await expect(table.locator("th[aria-sort]")).toHaveCount(sorted);
  for (const row of await table.locator("tbody tr").all()) await expect(row.getByRole("rowheader")).toHaveCount(1);
}

test("the Compendium with the SRD and the packs: the first page, each list, an entry of each type, the links, the Edit button and My Content (ORC-401)", async ({
  page,
}) => {
  test.slow();
  await loadPacks(page);
  // My Content: a pack shows only the types that it holds (ORC-423).
  await expect(page.getByRole("row", { name: /^community-gmbinder-homebrew/ })).toContainText("7 spells, 3 subclasses, 2 selections");
  await expect(page.getByRole("table", { name: "Packs" })).not.toContainText(/\b0 [a-z]/);
  // The page of a pack: an item name of a pack that is on is a link to its entry; the names of a pack that is off are not.
  const off = await openPack(page, "warlock-test-content");
  await expect(off.getByRole("checkbox", { name: "Keen Mind" })).toBeVisible();
  await expect(off.getByRole("link", { name: "Keen Mind", exact: true })).toHaveCount(0);
  // The name of a pack boon links to the Pact Boon feature of the Warlock that a character gets.
  const tricks = await openPack(page, "Tricks");
  await expect(tricks.getByRole("link", { name: "Pact of the Tide", exact: true })).toHaveAttribute("href", "/compendium/classes/srd/warlock#pact-boon");
  const gmbinder = await openPack(page, "community-gmbinder-homebrew");
  await expect(gmbinder.getByRole("link", { name: "Waves Domain", exact: true })).toHaveAttribute(
    "href",
    "/compendium/subclasses/pack/community-gmbinder-homebrew/waves-domain",
  );
  // A pack spell opens from the page of its pack. Its Edit button opens the form, and Save returns to the entry with
  // the change (ORC-400).
  await gmbinder.getByRole("link", { name: "Razor Wind", exact: true }).click();
  const razorWind = "/compendium/spells/pack/community-gmbinder-homebrew/razor-wind";
  await expect(page).toHaveURL(razorWind);
  await expect(page.getByRole("heading", { level: 1, name: "Razor Wind" })).toBeVisible();
  await page.goBack();
  await expect(gmbinder.getByRole("checkbox", { name: "Razor Wind" })).toBeChecked();
  await page.goForward();
  // The pack page has an Edit link in each row, so wait for the entry before the click.
  await expect(page).toHaveURL(razorWind);
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page).toHaveURL("/content/edit/spell/community-gmbinder-homebrew/razor-wind");
  await page.getByRole("textbox", { name: "Range" }).fill("Self (90ft line)");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(razorWind);
  await expect(page.getByText("Self (90ft line)")).toBeVisible();

  // The first page: a card is one link with the name as its text, then the total and the counts, which leave out the
  // pack that is off, and the credit line is at the foot.
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Compendium" }).click();
  const cards = page.getByRole("list", { name: "Types" }).getByRole("listitem");
  await expect(cards).toHaveText([
    "Classes1312 SRD1 homebrew",
    "Spells328319 SRD9 homebrew",
    "Races109 SRD1 homebrew",
    "Backgrounds11 SRD",
    "Feats21 SRD1 homebrew",
    "Weapons3737 SRD",
    "Armor1313 SRD",
    "Gear156156 SRD",
    "Magic items331327 SRD4 homebrew",
  ]);
  for (const card of await cards.all()) await expect(card.getByRole("link")).toHaveCount(1);
  await expect(page.getByText(/This work includes material taken from the System Reference Document 5\.1/)).toBeVisible();

  // The class list: cards, also the pack class with missing fields. A class entry links to its subclasses, and the link
  // back of a subclass is its class.
  await cards.getByRole("link", { name: "Classes" }).click();
  await expect(page.locator("span[aria-live=polite]")).toHaveText("13 classes");
  await expect(page.getByRole("link", { name: "Back to Compendium" })).toBeVisible();
  const classes = page.getByRole("list", { name: "Classes" }).getByRole("listitem");
  for (const card of await classes.all()) await expect(card.getByRole("link")).toHaveCount(1);
  await page.getByRole("link", { name: "Cleric", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cleric" })).toBeVisible();
  await page.getByRole("link", { name: "Waves Domain" }).click();
  await expect(page).toHaveURL("/compendium/subclasses/pack/community-gmbinder-homebrew/waves-domain");
  await expect(page.getByRole("heading", { level: 3, name: "Blessing of the Depths" })).toBeVisible();
  // The link back and the Class link of the source row (ORC-414).
  for (const link of await page.getByRole("link", { name: "Cleric" }).all()) await expect(link).toHaveAttribute("href", "/compendium/classes/srd/cleric");

  // The Warlock: the pack boons are in its Pact Boon feature, and it links to the list of the eldritch invocations,
  // whose Back button returns to it.
  await page.goto("/compendium/classes/srd/warlock");
  const pactBoon = page.locator("#pact-boon").locator("xpath=ancestor::section[1]");
  await expect(pactBoon).toContainText("Pact of the Tide. The sea answers you.");
  await expect(pactBoon).toContainText("SourceTricks");
  await page.getByRole("link", { name: "All eldritch invocations" }).click();
  await checkTableList(page, "Eldritch invocations", "32 eldritch invocations", { back: "Back to Warlock" });
  // A marked link of the SRD text opens the spell.
  await page.getByRole("link", { name: "Agonizing Blast" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Agonizing Blast" })).toBeVisible();
  await page.getByRole("paragraph").filter({ hasText: "When you cast" }).getByRole("link", { name: "eldritch blast" }).click();
  await expect(page).toHaveURL("/compendium/spells/srd/eldritch-blast");

  // The spells table: the level chips are toggle buttons, and the class menu and the School and components popup open.
  await page.goto("/compendium/spells");
  await checkTableList(page, "Spells", "328 spells");
  const fourth = page.getByRole("group", { name: "Level" }).getByRole("button", { name: "4th" });
  await expect(fourth).toHaveAttribute("aria-pressed", "false");
  await fourth.click();
  await expect(fourth).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Class" }).press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.getByRole("button", { name: "School and components" }).click();
  await expect(page.getByRole("button", { name: "School and components" })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  // A pack spell: a link from the data opens a class, and the Edit button opens the form, whose Cancel returns.
  await page.getByRole("table", { name: "Spells" }).getByRole("link", { name: "Razor Wind" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Razor Wind" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Druid" })).toHaveAttribute("href", "/compendium/classes/srd/druid");
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("form", { name: "Edit spell" })).toBeVisible();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(razorWind);
  // The spell with missing fields shows the name of the importer, and the cells that the pack does not give are empty.
  await page.goto("/compendium/spells?q=missing");
  await expect(page.getByRole("table", { name: "Spells" }).getByRole("row").nth(1)).toHaveText("[Missing Spell Name]Cantripdrift-07-missing-fields");
  await page.getByRole("link", { name: "[Missing Spell Name]" }).click();
  await expect(page.getByText("A spell entry missing its name, level and school.")).toBeVisible();

  // The races list, with the pack race that has the key of the SRD Dwarf and no subrace of the pack that is off.
  await page.goto("/compendium/races");
  await checkTableList(page, "Races", "10 races, 4 subraces");
  await expect(page.getByRole("link", { name: "Dark Elf (Drow)" })).toHaveCount(0);
  await page.getByRole("link", { name: "Dwarf" }).first().click();
  await expect(page).toHaveURL("/compendium/races/srd/dwarf");
  await expect(page.getByText("Characters get the Dwarf of Tricks in place of this one.")).toBeVisible();
  await page.getByRole("link", { name: "Hill Dwarf" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Dwarven Toughness" })).toBeVisible();
  // The pack Dwarf is the race that a character gets, so its entry has no line about the other source.
  await page.goto("/compendium/races/pack/Tricks/dwarf");
  await expect(page.getByRole("heading", { level: 1, name: "Dwarf" })).toBeVisible();
  await expect(page.getByText("Speed")).toBeVisible();
  await expect(page.getByText(/Characters get the/)).toHaveCount(0);

  // The backgrounds list and the SRD background; the feats list and the pack feat that has the key of the SRD Grappler.
  await page.goto("/compendium/backgrounds");
  await checkTableList(page, "Backgrounds", "1 background");
  await page.getByRole("link", { name: "Acolyte" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Shelter of the Faithful" })).toBeVisible();
  await page.goto("/compendium/feats");
  await checkTableList(page, "Feats", "2 feats");
  await page.getByRole("table", { name: "Feats" }).getByRole("row").filter({ hasText: "Tricks" }).getByRole("link", { name: "Grappler" }).click();
  await expect(page.getByText("Characters get the Grappler of the SRD in place of this one.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/content/edit/feat/Tricks/grappler");
  // A character gets the SRD Grappler, so its entry has no line about the other source.
  await page.getByRole("link", { name: "Grappler of the SRD" }).click();
  await expect(page).toHaveURL("/compendium/feats/srd/grappler");
  await expect(page.getByText("Prerequisite")).toBeVisible();
  await expect(page.getByText(/Characters get the/)).toHaveCount(0);

  // The item types (ORC-566, ORC-567): each list, a link in the contents of a pack, and a homebrew magic item, whose form
  // returns to its entry. The unit tests of the lists and the entries have the filters and the facts.
  await page.goto("/compendium/weapons");
  await checkTableList(page, "Weapons", "37 weapons", { sorted: 0 });
  await page.goto("/compendium/armor");
  await checkTableList(page, "Armor", "13 armor items", { sorted: 0 });
  await page.goto("/compendium/gear");
  await checkTableList(page, "Gear", "156 gear items");
  await page.getByRole("link", { name: "Explorer's Pack" }).click();
  await page.getByRole("link", { name: "Torch × 10" }).click();
  await expect(page).toHaveURL("/compendium/gear/srd/torch");
  await page.goto("/compendium/magic-items");
  await checkTableList(page, "Magic items", "331 magic items");
  await page.getByRole("link", { name: "Emberbrand" }).click();
  await expect(page).toHaveURL("/compendium/magic-items/homebrew/emberbrand");
  await expect(page.getByText("SourceHomebrew")).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page).toHaveURL("/content/edit/magicItem/emberbrand");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL("/compendium/magic-items/homebrew/emberbrand");
  await expect(page.getByRole("heading", { level: 1, name: "Emberbrand" })).toBeVisible();

  // The pack class with missing fields: the wait line of its level table is a status region, then the table shows.
  await page.goto("/compendium/classes/pack/drift-07-missing-fields/unnamed-class");
  await expect(page.getByRole("status").filter({ hasText: "Making the level table" })).toBeVisible();
  const levels = page.getByRole("table", { name: "[Missing Name] by level" });
  await expect(levels.getByRole("rowheader", { name: "1st" })).toBeVisible();
  await expect(levels.getByRole("columnheader")).toHaveText(["Level", "Proficiency bonus", "Features"]);
});

test("each page of the Compendium at 390: no page scrolls sideways, and each table shows the columns of the spec (ORC-401)", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 844 });
  await loadPacks(page);
  // My Content and the page of a pack (ORC-423): the packs table hides its Content column, and the items table its Type column.
  for (const [path, name, columns] of [
    ["/content", "Packs", ["Pack", "Entries", "Interactivity", "In characters"]],
    ["/content/pack/community-gmbinder-homebrew", "Entries of community-gmbinder-homebrew", ["Name", "In characters", "Edit", "Delete"]],
  ] as const) {
    await page.goto(path);
    const headings = page.getByRole("table", { name }).getByRole("columnheader");
    await expect(headings.first()).toBeVisible();
    const shown = await headings.evaluateAll((cells) => cells.filter((cell) => (cell as HTMLElement).offsetParent !== null).map((cell) => cell.textContent));
    expect(shown, path).toEqual(columns);
    await noSideScroll(page);
  }
  // The first page and the class list: the cards are in one column.
  for (const [path, list] of [
    ["/compendium", "Types"],
    ["/compendium/classes", "Classes"],
  ]) {
    await page.goto(path);
    const cards = page.getByRole("list", { name: list }).getByRole("listitem");
    await expect(cards.first()).toBeVisible();
    const lefts = new Set(await cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().left)));
    expect(lefts.size, path).toBe(1);
    await noSideScroll(page);
  }
  // The tables show only the columns of the spec at 390.
  for (const [path, name, columns] of [
    ["/compendium/spells", "Spells", ["Name", "Level", "School"]],
    ["/compendium/races", "Races", ["Name", "Source"]],
    ["/compendium/backgrounds", "Backgrounds", ["Name", "Source"]],
    ["/compendium/feats", "Feats", ["Name", "Source"]],
    ["/compendium/invocations", "Eldritch invocations", ["Name", "Source"]],
    ["/compendium/weapons", "Weapons", ["Name", "Damage"]],
    ["/compendium/armor", "Armor", ["Name", "Armor Class"]],
    ["/compendium/gear", "Gear", ["Name", "Cost"]],
    ["/compendium/magic-items", "Magic items", ["Name", "Rarity"]],
  ] as const) {
    await page.goto(path);
    const headings = page.getByRole("table", { name }).getByRole("columnheader");
    await expect(headings.first()).toBeVisible();
    const shown = await headings.evaluateAll((cells) => cells.filter((cell) => (cell as HTMLElement).offsetParent !== null).map((cell) => cell.textContent));
    expect(shown, path).toEqual(columns);
    await noSideScroll(page);
  }
  // An entry of each type, also the pack items with missing fields.
  for (const [path, heading] of [
    ["/compendium/classes/srd/warlock", "Warlock"],
    ["/compendium/classes/pack/drift-07-missing-fields/unnamed-class", "[Missing Name]"],
    ["/compendium/subclasses/pack/community-gmbinder-homebrew/waves-domain", "Waves Domain"],
    ["/compendium/spells/srd/fireball", "Fireball"],
    ["/compendium/spells/pack/drift-07-missing-fields/unfinished-bolt", "[Missing Spell Name]"],
    ["/compendium/races/srd/dwarf", "Dwarf"],
    ["/compendium/races/pack/Tricks/dwarf", "Dwarf"],
    ["/compendium/subraces/srd/hill-dwarf", "Hill Dwarf"],
    ["/compendium/backgrounds/srd/acolyte", "Acolyte"],
    ["/compendium/feats/pack/Tricks/grappler", "Grappler"],
    ["/compendium/invocations/srd/agonizing-blast", "Agonizing Blast"],
    ["/compendium/weapons/srd/net", "Net"],
    ["/compendium/armor/srd/plate", "Plate"],
    ["/compendium/gear/srd/explorers-pack", "Explorer's Pack"],
    ["/compendium/magic-items/srd/weapon-1", "Weapon, +1"],
    ["/compendium/magic-items/homebrew/emberbrand", "Emberbrand"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await noSideScroll(page);
  }
  // The page of a pack that is not there: a long pack name with no space wraps in the title and in the text (ORC-490).
  const long = "Averyveryverylongpacknamewithnospaceinitatallthatgoesonandon";
  await page.goto(`/compendium/spells/pack/${long}/razor-wind`);
  await expect(page.getByRole("heading", { level: 1, name: `The pack "${long}" is not in your Compendium` })).toBeVisible();
  await noSideScroll(page);
  // The box of the level table can take focus, and the arrow keys scroll it.
  await page.goto("/compendium/classes/srd/wizard");
  const box = page.getByRole("region", { name: "Wizard by level" });
  await box.focus();
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await noSideScroll(page);
});
