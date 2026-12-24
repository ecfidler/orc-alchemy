// Tests of the items on the sheet (ORC-562, docs/design/inventory.md "The Items tab" and "The entries of an item"): the
// rows of the items with uses, and the engine entries that they replace, with the entries of the real engine.
import { expect, test } from "vitest";
import { fighter, inventoryFor, inventoryTestHooks, withItem } from "../components/test-inventory.tsx";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { type Sheet, toSheet } from "../engine/sheet.ts";
import { allFeatures } from "../engine/sheet-features.ts";
import { itemIdentity, MAGIC_LISTS } from "./identity.ts";
import { setItemQuantity, setUsesByHand } from "./item-changes.ts";
import { itemData } from "./item-data.ts";
import { sheetWithItems } from "./sheet-items.ts";
import { NO_USES } from "./uses-form.ts";

inventoryTestHooks();

/** The sheet of an entity as the engine gives it, and with its items. */
function sheets(entity: StrictEntity): { plain: Sheet; sheet: Sheet } {
  const built = engine().evaluate(entity).built;
  const plain = toSheet(built, entity);
  return { plain, sheet: sheetWithItems(plain, inventoryFor(entity, built)) };
}

/** The entries of items, as "<key of the source>: <name>", in the two lists of features that a sheet has. */
const entries = (sheet: Sheet) => {
  const names = (features: Sheet["features"]) => allFeatures(features).flatMap((f) => (f.source.kind === "item" ? [`${f.source.key}: ${f.name}`] : []));
  expect(names(sheet.resources!.features)).toEqual(names(sheet.features));
  return names(sheet.features);
};

/** The items whose data replaces an engine entry. */
const COLORS = ["black", "blue", "brass", "bronze", "copper", "gold", "green", "red", "silver", "white"];
const REPLACED: [string, string][] = [
  ...COLORS.map((color): [string, string] => ["magic-armor", `dragon-scale-mail-${color}`]),
  ...["cape-of-the-mountebank", "circlet-of-blasting", "cloak-of-arachnida", "cloak-of-the-bat", "eyes-of-charming"].map((key): [string, string] => [
    "other-magic-items",
    key,
  ]),
];

test.each(REPLACED)("%s/%s: the engine gives one entry with a count, and the row of the item replaces it", (list, key) => {
  const { plain, sheet } = sheets(withItem(fighter(), list, key, true));
  const own = (all: string[]) => all.filter((entry) => entry.startsWith(`${list}/${key}: `));
  const magicList = MAGIC_LISTS.find((name) => name === list)!;
  expect(itemData(magicList, key)?.replacesEngineFeatures).toHaveLength(1);
  expect(own(entries(plain))).toHaveLength(1);
  expect(own(entries(sheet))).toEqual([]);
  expect(sheet.items?.find((item) => item.identity === itemIdentity(magicList, key))?.count).toBeDefined();
});

test("an entry goes also when the user set the uses of the item by hand to none, and the item then has no row", () => {
  const identity = "other-magic-items/cape-of-the-mountebank";
  const entity = setUsesByHand(engine(), withItem(fighter(), "other-magic-items", "cape-of-the-mountebank", true), identity, {
    uses: NO_USES,
    consumable: false,
  });
  const { sheet } = sheets(entity);
  expect(entries(sheet)).toEqual([]);
  expect(sheet.items?.some((item) => item.identity === identity)).toBe(false);
});

test("an entry with no count stays, and the Driftglobe keeps its entry with its count", () => {
  const { sheet } = sheets(withItem(withItem(fighter(), "other-magic-items", "driftglobe", true), "other-magic-items", "boots-of-levitation", true));
  const items = allFeatures(sheet.features).filter((f) => f.source.kind === "item");
  expect(items.map((f) => [f.name, f.uses?.amount]).sort()).toEqual([
    ["Driftglobe Emanation (daylight)", 1],
    ["Driftglobe Emanation (light)", undefined],
    ["Driftglobe Hover", undefined],
    ["Levitate", undefined],
  ]);
});

test("the rows are the items with a count, with options or with Consumable, by name", () => {
  const potions = setItemQuantity(engine(), withItem(fighter(), "other-magic-items", "potion-of-healing"), "other-magic-items/potion-of-healing", 3);
  const { sheet } = sheets(withItem(potions, "magic-weapons", "staff-of-fire"));
  const rows = sheet.items!.map((item) => item.name);
  expect(rows).toEqual([...rows].sort((a, b) => a.localeCompare(b)));
  expect(rows).toContain("Potion Of Healing");
  expect(rows).toContain("Staff Of Fire");
  // The Amulet of Health and the longsword of the fighter have no uses.
  expect(rows.filter((name) => /amulet|longsword/i.test(name))).toEqual([]);
});

test("without an Inventory, as while it loads and on a sheet with no Inventory (the 2024 sheet), the sheet does not change", () => {
  const { plain } = sheets(withItem(fighter(), "other-magic-items", "cape-of-the-mountebank", true));
  expect(sheetWithItems(plain, null)).toBe(plain);
  expect(sheetWithItems(plain, undefined)).toBe(plain);
});
