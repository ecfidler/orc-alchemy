// Tests of the record of the item facts (ORC-551, docs/design/inventory.md "The record", "The identity of an item",
// "The custom item" and "Item notes"): the facts read back as written, an empty part goes, a custom item gets its id at
// the first change, a remove takes the facts and keeps the spent count, and an export, an import and a new class keep
// the record.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addNamedCustomItem, changeCustomItem, customItems, removeCustomItem, storedItems } from "../engine/equipment.ts";
import { characterFile, exportBundle, readCharacterFile } from "../engine/import.ts";
import { addAClass } from "../engine/new-character.ts";
import { setSpentCounts, spentCounts } from "../engine/spent.ts";
import {
  allItemFacts,
  changeItemFacts,
  customElements,
  type ItemFacts,
  itemFacts,
  itemSize,
  removeItemFacts,
  setItemFacts,
  setItemSize,
  setVariantEncumbrance,
  variantEncumbrance,
  withCustomIds,
  withoutPickFacts,
} from "./facts.ts";
import { customIdentity } from "./identity.ts";

beforeAll(() => loadEngine());

const VALUES = "~:orcpub.entity.strict/values";
const FACTS = "~:orc-alchemy.items/facts";
const NAME = "~:orcpub.dnd.e5.character.equipment/name";
const QUANTITY = "~:orcpub.dnd.e5.character.equipment/quantity";
const ID = "~:orc-alchemy.items/id";
const valuesOf = (entity: StrictEntity) => (JSON.parse(JSON.stringify(entity))[VALUES] ?? {}) as Record<string, unknown>;
const withRaw = (entity: StrictEntity, key: string, value: unknown) => {
  const copy = JSON.parse(JSON.stringify(entity));
  copy[VALUES] = { ...(copy[VALUES] ?? {}), [key]: value };
  return copy;
};
const cleric = (): StrictEntity => JSON.parse(readFileSync(join(import.meta.dirname, "../../e2e/cleric-6-paladin-4.strict.json"), "utf8"));
/** The cleric with custom items as the old app saved them: a name and a quantity, no id. */
const withOldCustomItems = (names: string[]) =>
  engine().setValue(
    cleric(),
    "custom-equipment",
    names.map((name) => ({ [NAME]: name, [QUANTITY]: 1 })),
  );

const FULL: ItemFacts = {
  notes: "^Blessed by the ~ shrine",
  uses: {
    unit: "~charge",
    amount: 7,
    recharge: "dawn",
    recover: "1d6 + 1",
    options: [
      { name: "Fireball", cost: 3 },
      { name: "Choice", cost: "choice" },
      { name: "Shield", uses: { amount: 1, recharge: "Dusk", recover: "all" } },
    ],
  },
  consumable: true,
  weight: 0.5,
  cost: 25,
  picked: { quantity: 2, equipped: false, removed: true },
};

test("a character with no facts has none; the facts read back as written, also through the JSON text that the store saves", () => {
  expect(allItemFacts(cleric()).size).toBe(0);
  expect(itemFacts(cleric(), "weapons/mace")).toEqual({});
  const written = setItemFacts(engine(), cleric(), "other-magic-items/wand-of-web", FULL);
  expect(itemFacts(written, "other-magic-items/wand-of-web")).toEqual(FULL);
  expect(itemFacts(JSON.parse(JSON.stringify(written)), "other-magic-items/wand-of-web")).toEqual(FULL);
  // A text that starts with "^" or "~" is escaped, so the engine does not read it as a cache reference or a tag.
  const stored = (valuesOf(written)[FACTS] as Record<string, Record<string, unknown>>)["other-magic-items/wand-of-web"]!;
  expect(stored["~:notes"]).toBe("~^Blessed by the ~ shrine");
});

test("an empty part goes, an item with no facts has no entry, and with no entry the key goes", () => {
  const e = engine();
  let entity: StrictEntity = setItemFacts(e, cleric(), "weapons/mace", { notes: "", uses: { options: [] }, picked: {} });
  expect(FACTS in valuesOf(entity)).toBe(false);
  entity = changeItemFacts(e, cleric(), "weapons/mace", { notes: "Heavy" });
  entity = changeItemFacts(e, entity, "weapons/dagger", { consumable: false });
  expect(allItemFacts(entity)).toEqual(
    new Map<string, ItemFacts>([
      ["weapons/mace", { notes: "Heavy" }],
      ["weapons/dagger", { consumable: false }],
    ]),
  );
  entity = changeItemFacts(e, entity, "weapons/mace", { notes: undefined });
  expect([...allItemFacts(entity).keys()]).toEqual(["weapons/dagger"]);
  expect(FACTS in valuesOf(changeItemFacts(e, entity, "weapons/dagger", { consumable: undefined }))).toBe(false);
});

test("a value that is not valid gives no facts, and a part that is not valid is left out", () => {
  for (const bad of [true, 3, "x", ["~:notes"]]) expect(allItemFacts(withRaw(cleric(), FACTS, bad)).size).toBe(0);
  const mixed = withRaw(cleric(), FACTS, {
    "weapons/mace": { "~:notes": 4, "~:weight": -1, "~:cost": 10, "~:picked": { "~:quantity": 2.5, "~:removed": "yes" } },
    "weapons/dagger": { "~:uses": { "~:amount": "3", "~:options": [{ "~:cost": 1 }, { "~:name": "Ok", "~:cost": "all" }] } },
    "weapons/club": "notes",
  });
  expect(allItemFacts(mixed)).toEqual(
    new Map<string, ItemFacts>([
      ["weapons/mace", { cost: 10, picked: { quantity: 2 } }],
      ["weapons/dagger", { uses: { options: [{ name: "Ok" }] } }],
    ]),
  );
});

test("a custom item that the old app saved gets an id when the user adds notes, and the notes stay after a reload", () => {
  const e = engine();
  const old = withOldCustomItems(["Shrine water"]);
  expect(customItems(old, "custom-equipment")[0]!.id).toBeNull();
  expect(allItemFacts(old).size).toBe(0);
  // Each writer of the items gives the ids first; a second call changes nothing.
  const entity = withCustomIds(e, old);
  expect(withCustomIds(e, entity)).toBe(entity);
  const [item] = customItems(entity, "custom-equipment");
  expect(item!.id).toMatch(/^[a-z0-9]{8}$/);
  const noted = changeItemFacts(e, entity, customIdentity(item!.id!), { notes: "From the river" });
  const reloaded = readCharacterFile(JSON.stringify(characterFile({ entity: noted }))).characters[0]!.entity;
  expect(customItems(reloaded, "custom-equipment")[0]!.id).toBe(item!.id);
  expect(itemFacts(reloaded, customIdentity(item!.id!))).toEqual({ notes: "From the river" });
});

test("each custom item gets its own id; the order and the other keys stay", () => {
  const e = engine();
  const old = withOldCustomItems(["A", "B"]);
  const twin = e.setValue(old, "custom-treasure", [
    { [NAME]: "C", [ID]: "aaaaaaaa" },
    { [NAME]: "D", [ID]: "aaaaaaaa" },
  ]);
  const ided = withCustomIds(e, twin);
  const newId = expect.stringMatching(/^[a-z0-9]{8}$/);
  expect(customElements(ided, "custom-equipment")).toEqual([
    { [NAME]: "A", [QUANTITY]: 1, [ID]: newId },
    { [NAME]: "B", [QUANTITY]: 1, [ID]: newId },
  ]);
  // The engine stores the quantity 0 for a treasure element with no quantity.
  expect(customElements(ided, "custom-treasure")).toEqual([
    { [NAME]: "C", [QUANTITY]: 0, [ID]: "aaaaaaaa" },
    { [NAME]: "D", [QUANTITY]: 0, [ID]: newId },
  ]);
  const ids = [...customItems(ided, "custom-equipment"), ...customItems(ided, "custom-treasure")].map((item) => item.id);
  expect(new Set(ids).size).toBe(4);
});

test("of two custom items with one name, the user removes one, and the other stays with its notes; Undo gets the facts back", () => {
  const e = engine();
  let entity: StrictEntity = addNamedCustomItem(e, cleric(), "custom-equipment", "New Custom Item", 1).entity;
  entity = addNamedCustomItem(e, entity, "custom-equipment", "New Custom Item", 1).entity;
  const [first, second] = customItems(entity, "custom-equipment").map((item) => item.id!);
  entity = changeCustomItem(e, entity, "custom-equipment", first!, { name: "Shrine water" });
  entity = changeCustomItem(e, entity, "custom-equipment", second!, { name: "Shrine water" });
  entity = changeItemFacts(e, entity, customIdentity(first!), { notes: "Cold" });
  entity = changeItemFacts(e, entity, customIdentity(second!), { notes: "Warm" });
  const removed = removeCustomItem(e, entity, "custom-equipment", first!);
  expect(customItems(removed.entity, "custom-equipment").map((item) => [item.id, item.name])).toEqual([[second, "Shrine water"]]);
  expect(itemFacts(removed.entity, customIdentity(second!))).toEqual({ notes: "Warm" });
  expect(itemFacts(removed.entity, customIdentity(first!))).toEqual({});
  expect(removed.facts).toEqual({ notes: "Cold" });
  expect(removed.identity).toBe(customIdentity(first!));
  expect(itemFacts(setItemFacts(e, removed.entity, removed.identity, removed.facts), customIdentity(first!))).toEqual({ notes: "Cold" });
});

test("a remove takes the facts of the item, and its spent count stays", () => {
  const e = engine();
  const identity = "other-magic-items/wand-of-web";
  let entity: StrictEntity = setItemFacts(e, cleric(), identity, { notes: "Sticky", uses: { amount: 7 } });
  entity = setSpentCounts(e, entity, new Map([[`item/${identity}`, 2]])) as StrictEntity;
  const { entity: next, identity: removed, facts } = removeItemFacts(e, entity, identity);
  expect(removed).toBe(identity);
  expect(facts).toEqual({ notes: "Sticky", uses: { amount: 7 } });
  expect(allItemFacts(next).size).toBe(0);
  expect(spentCounts(next).get(`item/${identity}`)).toBe(2);
});

test("a potion in Gear and a Potion of Healing in Magic items have two identities: to spend the magic potion does not change the gear potion", () => {
  const e = engine();
  let entity: StrictEntity = e.addInventoryItem(cleric(), "equipment", "potion-of-healing");
  entity = e.addInventoryItem(entity, "other-magic-items", "potion-of-healing");
  const quantity = storedItems(entity, "equipment").find((item) => item.key === "potion-of-healing")!.quantity;
  entity = setSpentCounts(e, entity, new Map([["item/other-magic-items/potion-of-healing", 1]])) as StrictEntity;
  expect(storedItems(entity, "equipment").find((item) => item.key === "potion-of-healing")!.quantity).toBe(quantity);
  expect([...spentCounts(entity)]).toEqual([["item/other-magic-items/potion-of-healing", 1]]);
});

test("a change of the starting equipment pick removes the picked facts and the uses by hand; the notes stay", () => {
  const e = engine();
  let entity: StrictEntity = setItemFacts(e, cleric(), "weapons/mace", { notes: "Old", picked: { equipped: false }, uses: { amount: 1 }, consumable: true });
  entity = setItemFacts(e, entity, "weapons/warhammer", { picked: { quantity: 2 } });
  entity = withoutPickFacts(e, entity, ["weapons/mace", "weapons/warhammer", "weapons/none"]);
  expect(allItemFacts(entity)).toEqual(new Map([["weapons/mace", { notes: "Old" }]]));
});

test("the size and the variant encumbrance: none by default, and a write of none removes the key", () => {
  const e = engine();
  expect(itemSize(cleric())).toBeNull();
  expect(variantEncumbrance(cleric())).toBe(false);
  const entity = setVariantEncumbrance(e, setItemSize(e, cleric(), "large"), true);
  expect(itemSize(entity)).toBe("large");
  expect(variantEncumbrance(entity)).toBe(true);
  expect(itemSize(withRaw(cleric(), "~:orc-alchemy.items/size", "~:colossal"))).toBeNull();
  expect(valuesOf(setVariantEncumbrance(e, setItemSize(e, entity, null), false))).toEqual(valuesOf(cleric()));
});

test("an export, an import and a new class keep a custom item with an id and the facts value", () => {
  const e = engine();
  let entity: StrictEntity = addNamedCustomItem(e, cleric(), "custom-treasure", "New Custom Item", 1).entity;
  const id = customItems(entity, "custom-treasure")[0]!.id!;
  entity = changeItemFacts(e, entity, customIdentity(id), { notes: "^Odd", weight: 0.5, cost: 2 });
  entity = setItemFacts(e, entity, "weapons/mace", FULL);
  entity = setVariantEncumbrance(e, setItemSize(e, entity, "small"), true);
  const check = (read: StrictEntity) => {
    expect(customItems(read, "custom-treasure").map((item) => item.id)).toEqual([id]);
    expect(itemFacts(read, customIdentity(id))).toEqual({ notes: "^Odd", weight: 0.5, cost: 2 });
    expect(itemFacts(read, "weapons/mace")).toEqual(FULL);
    expect(itemSize(read)).toBe("small");
    expect(variantEncumbrance(read)).toBe(true);
  };
  for (const text of [JSON.stringify(characterFile({ entity })), JSON.stringify(exportBundle([{ entity }], "test"))])
    check(readCharacterFile(text).characters[0]!.entity);
  const withClass = addAClass(e, entity, "wizard");
  expect(JSON.stringify(withClass)).toContain("wizard");
  check(withClass);
  // The character still builds with the new keys.
  expect(e.evaluate(withClass).built["max-hit-points"]).toBeGreaterThan(0);
});
