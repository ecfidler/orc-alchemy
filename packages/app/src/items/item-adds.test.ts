// Tests of the list to add from and the writes of an add (ORC-559, docs/design/inventory.md "Add an item", "The custom
// item" and "The identity of an item").
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { buildTemplate, engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { customItems, hand, itemWeights, storedItems, storedItemValue } from "../engine/equipment.ts";
import { characterFile, exportBundle, readCharacterFile } from "../engine/import.ts";
import { keyToName } from "../engine/sheet-text.ts";
import { srdList } from "../engine/srd-lists.ts";
import { loadWeightRules } from "../engine/weight-rules.ts";
import { itemInfoOf, removePickedItem } from "./equipped.ts";
import { allItemFacts, customElements, customIdOf, itemFacts, withCustomIds } from "./facts.ts";
import { customIdentity } from "./identity.ts";
import { inventoryOf } from "./inventory.ts";
import { type AddRow, addCounts, addCustom, addedToast, addItem, addRows, changeCustom, SEARCH_LIMIT, searchAddRows, TYPE_MORE } from "./item-adds.ts";
import { refOf } from "./item-changes.ts";
import type { Rec } from "./item-lines.ts";

let magic: Rec[];
beforeAll(async () => {
  await loadEngine();
  magic = (await srdList("magic-items")) as Rec[];
});

const fixture = (file: string): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../../../fixtures/characters", file), "utf8"));
const rowsFor = (homebrew: Rec[] = []) => addRows(buildTemplate(undefined, { magicItems: homebrew }).shape, magic, homebrew);
const rowNamed = (rows: AddRow[], name: string) => rows.find((row) => row.name === name)!;

const NAME = "~:orcpub.dnd.e5.character.equipment/name";
const QUANTITY = "~:orcpub.dnd.e5.character.equipment/quantity";
const ID = "~:orc-alchemy.items/id";
const EQUIPPED = "~:orcpub.dnd.e5.character.equipment/equipped?";

const WAND: Rec = {
  "~:orcpub.dnd.e5.magic-items/name": "Wand of Embers",
  "~:orcpub.dnd.e5.magic-items/type": "~:wand",
  "~:orcpub.dnd.e5.magic-items/rarity": "~:rare",
};

test("the four type rows count the rows of the data: one row for each magic item name", () => {
  const counts = addCounts(rowsFor());
  expect(Object.fromEntries(counts)).toEqual({ weapon: 40, armor: 14, "magic-item": 337, gear: 162 });
});

test('"Weapon, +1" is one row with one option for each base item; its Club option is the engine option of the Club', () => {
  const weapon = rowNamed(rowsFor(), "Weapon, +1");
  expect(weapon.options.length).toBeGreaterThan(1);
  const club = weapon.options.find((option) => option.base === "Club")!;
  expect(club).toMatchObject({ list: "magic-weapons" });
  expect(magic.find((record) => record.key === club.key)?.["base-key"]).toBe("club");
});

test("a homebrew magic item with the key of an SRD item gives no second option: the row is the SRD item", () => {
  const own = (name: string, type: string): Rec => ({ ...WAND, "~:orcpub.dnd.e5.magic-items/name": name, "~:orcpub.dnd.e5.magic-items/type": `~:${type}` });
  const rows = rowsFor([own("Wand of Fireballs", "wand")]);
  const wands = rows.filter((row) => row.name === "Wand of Fireballs");
  expect(wands).toEqual([rowNamed(rowsFor(), "Wand of Fireballs")]);
  expect(wands[0]).toMatchObject({ homebrew: false, id: "other-magic-items/wand-of-fireballs" });
  expect(wands[0]!.options).toHaveLength(1);
  // The same key in another engine list is another option: the character gets the homebrew item.
  const potion = rowsFor([own("Potion of Healing", "armor")]).filter((row) => row.name === "Potion of Healing");
  expect(potion.map((row) => [row.id.split("/")[0], row.homebrew]).sort()).toEqual([
    ["magic-armor", true],
    ["other-magic-items", false],
  ]);
});

test("the search finds the rope of Gear; a homebrew magic item that is on is a row of Magic items with the tag Homebrew", () => {
  const rows = rowsFor([WAND]);
  expect(searchAddRows(rows, "rope").rows.map((row) => [row.type, row.name])).toContainEqual(["gear", "Rope, hempen"]);
  expect(searchAddRows(rows, "rope").more).toBe(false);
  expect(rowNamed(rows, "Wand of Embers")).toMatchObject({ type: "magic-item", homebrew: true, id: "other-magic-items/wand-of-embers" });
});

test("a broad search shows 50 item rows, the first ones by name, and tells the user to type more", () => {
  const rows = rowsFor();
  const found = rows.filter((row) => row.name.toLocaleLowerCase().includes("e"));
  expect(found.length).toBeGreaterThan(SEARCH_LIMIT);
  expect(searchAddRows(rows, "e")).toEqual({ rows: found.slice(0, SEARCH_LIMIT), more: true });
  expect(SEARCH_LIMIT).toBe(50);
  expect(TYPE_MORE).toBe("Type more to see more items.");
});

test('the toast of an add: "Dagger added. The character has 3." for an item that the character has', () => {
  expect(addedToast("Rope, hempen", 0)).toBe("Rope, hempen added.");
  expect(addedToast("Dagger", 2)).toBe("Dagger added. The character has 3.");
});

test("an add takes 1 more of a stored item; a new magic armor and a new armor are not equipped", () => {
  const e = engine();
  let entity = fixture("fighter-20.strict.json");
  entity = addItem(e, entity, e.evaluate(entity).built, { list: "weapons", key: "dagger" }, 0);
  entity = addItem(e, entity, e.evaluate(entity).built, { list: "weapons", key: "dagger" }, 1);
  expect(storedItemValue(entity, "weapons", "dagger")).toEqual({ [EQUIPPED]: false, [QUANTITY]: 2 });
  entity = addItem(e, entity, e.evaluate(entity).built, { list: "magic-armor", key: "plate-1" }, 0);
  expect(storedItems(entity, "magic-armor").find((item) => item.key === "plate-1")?.equipped).toBe(false);
  // A character with no stored worn pair: the new armor does not become the best pair.
  let bare = e.setValue(e.setValue(fixture("fighter-20.strict.json"), "worn-armor", null), "wielded-shield", null) as StrictEntity;
  bare = addItem(e, bare, e.evaluate(bare).built, { list: "armor", key: "padded" }, 0);
  expect(hand(bare, "worn-armor")).not.toBe("padded");
});

test("an add of a stored item that a pick also gives takes 1 more than the row shows, in its picked facts", () => {
  const e = engine();
  // The picks give 2 handaxes; the stored handaxe has the quantity 1, and the row shows 2.
  let entity = e.addInventoryItem(fixture("fighter-20.strict.json"), "weapons", "handaxe") as StrictEntity;
  entity = addItem(e, entity, e.evaluate(entity).built, { list: "weapons", key: "handaxe" }, 2);
  expect(itemFacts(entity, "weapons/handaxe").picked?.quantity).toBe(3);
});

test("an add of an item whose pick the user removed gives a row with the quantity 1", async () => {
  const e = engine();
  const removed = removePickedItem(e, fixture("fighter-20.strict.json"), "weapons", "handaxe").entity;
  const entity = addItem(e, removed, e.evaluate(removed).built, { list: "weapons", key: "handaxe" }, 0);
  expect(storedItemValue(entity, "weapons", "handaxe")).toEqual({ [EQUIPPED]: false, [QUANTITY]: 1 });
  expect(itemFacts(entity, "weapons/handaxe")).toEqual({ picked: { quantity: 1 } });
  const data = { info: itemInfoOf(await srdList("armor"), magic), itemName: keyToName, engineWeights: await itemWeights(), rules: await loadWeightRules() };
  const row = inventoryOf(entity, e.evaluate(entity).built, data).items.find((item) => item.identity === "weapons/handaxe");
  expect(row?.quantity).toBe(1);
});

test("a custom item with its fields: its element has the name, the quantity and the id; a type change keeps the whole element and the notes", () => {
  const e = engine();
  const added = addCustom(e, fixture("fighter-20.strict.json"), { name: "Shrine water", type: "gear", quantity: 3, weight: 0.5, cost: 2, notes: "Blessed." });
  const [element] = customElements(added.entity, "custom-equipment").filter((custom) => custom[NAME] === "Shrine water");
  expect(element).toEqual({ [NAME]: "Shrine water", [QUANTITY]: 3, [ID]: added.identity.slice("custom/".length) });
  expect(customIdentity(customIdOf(element!)!)).toBe(added.identity);
  expect(itemFacts(added.entity, added.identity)).toEqual({ weight: 0.5, cost: 2, notes: "Blessed." });
  const moved = changeCustom(e, added.entity, added.identity, { name: "Shrine water", type: "treasure", quantity: 3, weight: 0.5, notes: "Blessed." });
  expect(customElements(moved, "custom-equipment").some((custom) => custom[NAME] === "Shrine water")).toBe(false);
  expect(customElements(moved, "custom-treasure").find((custom) => custom[NAME] === "Shrine water")).toEqual(element);
  expect(itemFacts(moved, added.identity)).toEqual({ weight: 0.5, notes: "Blessed." });
});

test("a custom item with its name, quantity, notes, weight and cost survives an export and an import", () => {
  const e = engine();
  const { entity, identity } = addCustom(e, fixture("fighter-20.strict.json"), {
    name: "Shrine water",
    type: "gear",
    quantity: 3,
    weight: 0.5,
    cost: 2,
    notes: "^Blessed.",
  });
  const element = customElements(entity, "custom-equipment").find((custom) => customIdentity(customIdOf(custom) ?? "") === identity);
  for (const text of [JSON.stringify(characterFile({ entity })), JSON.stringify(exportBundle([{ entity }], "test"))]) {
    const back = readCharacterFile(text).characters[0]!.entity;
    expect(customElements(back, "custom-equipment").find((custom) => customIdentity(customIdOf(custom) ?? "") === identity)).toEqual(element);
    expect(allItemFacts(back)).toEqual(allItemFacts(entity));
  }
});

test("a custom item that the old app saved keeps its identity at its first write", () => {
  const e = engine();
  const old = e.setValue(fixture("fighter-20.strict.json"), "custom-equipment", [{ "~:orcpub.dnd.e5.character.equipment/name": "Lucky coin" }]) as StrictEntity;
  const planned = refOf(old, "custom/none");
  expect(planned).toBeNull();
  const ided = withCustomIds(e, old);
  const id = customItems(ided, "custom-equipment")[0]!.id!;
  // The id that the write gives is the id that the entity plans before it.
  expect(refOf(old, customIdentity(id))).toEqual({ custom: "custom-equipment", ref: id });
});
