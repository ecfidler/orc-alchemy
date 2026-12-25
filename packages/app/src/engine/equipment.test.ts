import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { type Built2014, engine, loadEngine, type StrictEntity } from "./engine.ts";
import {
  addNamedCustomItem,
  changeCustomItem,
  customItems,
  itemWeights,
  pickedItems,
  removeCustomItem,
  restoreStoredItem,
  setAttuned,
  setCarried,
  setStoredQuantity,
  storedItems,
  storedItemValue,
  storeNewItem,
  writeWornPair,
} from "./equipment.ts";
import { sheetOf } from "./sheet.ts";
import { UNNAMED_ITEM } from "./sheet-text.ts";

const charactersDir = join(import.meta.dirname, "../../../../fixtures/characters");
const readJson = (file: string) => JSON.parse(readFileSync(join(charactersDir, file), "utf8"));

beforeAll(() => loadEngine());

/** fighter-20 without its armor, magic items, hands and attunement: as it is before the Equipment step. */
function unequippedFighter20() {
  const strict = readJson("fighter-20.strict.json");
  const lists = ["~:armor", "~:magic-weapons", "~:other-magic-items"];
  strict["~:orcpub.entity.strict/selections"] = strict["~:orcpub.entity.strict/selections"].filter(
    (s: Record<string, string>) => !lists.includes(s["~:orcpub.entity.strict/key"]),
  );
  for (const key of ["worn-armor", "wielded-shield", "main-hand-weapon", "attuned-magic-items"]) {
    delete strict["~:orcpub.entity.strict/values"][`~:orcpub.dnd.e5.character/${key}`];
  }
  return strict;
}

test("fighter-20 equipped from scratch by the builder's calls builds as the fixture", () => {
  const e = engine();
  let entity: StrictEntity = unequippedFighter20();
  entity = e.addInventoryItem(entity, "armor", "plate");
  entity = e.addInventoryItem(entity, "magic-weapons", "longsword-1");
  entity = e.addInventoryItem(entity, "other-magic-items", "amulet-of-health");
  entity = writeWornPair(e, entity, { armor: "plate", shield: "shield" });
  // The app has no control for a weapon hand (ORC-523); the golden of the old app has one.
  entity = e.setValue(entity, "main-hand-weapon", "~:longsword-1");
  entity = setAttuned(e, entity, "amulet-of-health", true);

  const { built } = e.evaluate(entity);
  const actual = JSON.parse(JSON.stringify(built));
  const expected = readJson("fighter-20.expected.json");
  expect(actual).toEqual(expected);

  const sheet = sheetOf(entity);
  expect(sheet.armorClass).toBe(20);
  expect(sheet.maxHitPoints).toBe(204);
  expect(sheet.weaponAttacks.find((w) => w.key === "longsword-1")).toMatchObject({ name: "Longsword +1", attackBonus: 12, damageModifier: 6 });
});

test("a change of the equipped state keeps the starting-equipment flag; a new quantity takes it off (ORC-565)", () => {
  const e = engine();
  const entity = readJson("fighter-20.strict.json");
  const raw = (entity: StrictEntity) =>
    JSON.parse(JSON.stringify(entity))
      ["~:orcpub.entity.strict/selections"].find((s: Record<string, string>) => s["~:orcpub.entity.strict/key"] === "~:equipment")
      ["~:orcpub.entity.strict/options"].find((o: Record<string, string>) => o["~:orcpub.entity.strict/key"] === "~:clothes-common")[
      "~:orcpub.entity.strict/map-value"
    ];
  const flag = "~:orcpub.dnd.e5.character.equipment/background-starting-equipment?";
  expect(raw(entity)[flag]).toBe(true);

  const uncarried = setCarried(entity, "equipment", "clothes-common", false);
  expect(raw(uncarried)[flag]).toBe(true);
  expect(storedItems(uncarried, "equipment").find((i) => i.key === "clothes-common")).toEqual({
    key: "clothes-common",
    quantity: 1,
    equipped: false,
    starting: true,
  });

  const two = setStoredQuantity(uncarried, "equipment", "clothes-common", 2);
  expect(raw(setStoredQuantity(uncarried, "equipment", "clothes-common", 1))[flag]).toBe(true);
  expect(flag in raw(two)).toBe(false);
  expect(raw(two)).toMatchObject({
    "~:orcpub.dnd.e5.character.equipment/equipped?": false,
    "~:orcpub.dnd.e5.character.equipment/quantity": 2,
  });
  expect(e.evaluate(two).built.equipment!["clothes-common"]).toMatchObject({
    "orcpub.dnd.e5.character.equipment/equipped?": false,
    "orcpub.dnd.e5.character.equipment/quantity": 2,
  });
});

test("setStoredQuantity writes the quantity and keeps the other keys of the stored item, without the starting flag (ORC-558, ORC-565)", () => {
  const entity = readJson("fighter-20.strict.json");
  const before = storedItemValue(entity, "equipment", "clothes-common")!;
  const { "~:orcpub.dnd.e5.character.equipment/background-starting-equipment?": flag, ...others } = before;
  expect(flag).toBe(true);
  const written = setStoredQuantity(entity, "equipment", "clothes-common", 4);
  expect(storedItemValue(written, "equipment", "clothes-common")).toEqual({ ...others, "~:orcpub.dnd.e5.character.equipment/quantity": 4 });
  // An item that the list does not store: the same entity.
  expect(setStoredQuantity(entity, "equipment", "abacus", 4)).toBe(entity);
});

test("the writes of a stored item need no content: a magic item whose homebrew content is off keeps its quantity field (ORC-565)", () => {
  const e = engine();
  const list = "other-magic-items";
  const entity = storeNewItem(e, e.emptyCharacter(), list, "wand-of-embers");
  const written = setStoredQuantity(setCarried(entity, list, "wand-of-embers", true), list, "wand-of-embers", 3);
  expect(storedItems(written, list)).toEqual([{ key: "wand-of-embers", quantity: 3, equipped: true }]);
  const value = storedItemValue(written, list, "wand-of-embers")!;
  expect(restoreStoredItem(e, e.removeInventoryItem(written, list, "wand-of-embers"), list, "wand-of-embers", value)).toEqual(written);
});

test("custom items: add, rename and count", () => {
  const e = engine();
  let entity: StrictEntity = e.emptyCharacter();
  entity = addNamedCustomItem(e, entity, "custom-treasure", "New Custom Item", 1).entity;
  const id = customItems(entity, "custom-treasure")[0]!.id!;
  expect(id).toMatch(/^[a-z0-9]{8}$/);
  expect(customItems(entity, "custom-treasure")).toEqual([{ id, name: "New Custom Item", quantity: 1, equipped: false, starting: false }]);
  entity = changeCustomItem(e, entity, "custom-treasure", id, { name: "Ruby" });
  entity = changeCustomItem(e, entity, "custom-treasure", id, { quantity: 3 });
  expect(customItems(entity, "custom-treasure")).toEqual([{ id, name: "Ruby", quantity: 3, equipped: false, starting: false }]);
});

test("the custom item writers write by id and keep the keys that they do not change (ORC-551)", () => {
  const e = engine();
  const STARTING = "~:orcpub.dnd.e5.character.equipment/class-starting-equipment?";
  const NAME = "~:orcpub.dnd.e5.character.equipment/name";
  const QUANTITY = "~:orcpub.dnd.e5.character.equipment/quantity";
  const ID = "~:orc-alchemy.items/id";
  // Two items as the old app saved them, with no id: the index names one until it has an id.
  let entity: StrictEntity = e.setValue(e.emptyCharacter(), "custom-equipment", [
    { [NAME]: "Rope", [STARTING]: true },
    { [NAME]: "Rope", "~:other": 1 },
  ]);
  expect(customItems(entity, "custom-equipment").map((item) => item.id)).toEqual([null, null]);
  entity = changeCustomItem(e, entity, "custom-equipment", 1, { quantity: 2 });
  const [first, second] = customItems(entity, "custom-equipment").map((item) => item.id!);
  entity = changeCustomItem(e, entity, "custom-equipment", first!, { quantity: 4 });
  const stored = (next: StrictEntity) => JSON.parse(JSON.stringify(next))["~:orcpub.entity.strict/values"]["~:orcpub.dnd.e5.character/custom-equipment"] ?? [];
  // The new quantity takes the starting flag off (ORC-565).
  const firstElement = { [NAME]: "Rope", [ID]: first, [QUANTITY]: 4 };
  expect(stored(entity)).toEqual([firstElement, { [NAME]: "Rope", "~:other": 1, [ID]: second, [QUANTITY]: 2 }]);
  // An id that no item has changes nothing; a remove takes only the item with the id.
  expect(stored(changeCustomItem(e, entity, "custom-equipment", "zzzzzzzz", { name: "X" }))).toEqual(stored(entity));
  expect(stored(removeCustomItem(e, entity, "custom-equipment", second!).entity)).toEqual([firstElement]);
});

test("Dueling gives fighter-5 its +2 damage, with the stored hands of the old app or without them (ORC-571)", () => {
  const e = engine();
  const strict = readJson("fighter-5.strict.json");
  for (const key of ["main-hand-weapon", "off-hand-weapon"]) delete strict["~:orcpub.entity.strict/values"][`~:orcpub.dnd.e5.character/${key}`];
  const damage = (entity: StrictEntity) => sheetOf(entity).weaponAttacks.find((w) => w.key === "longsword")!.damageModifier;
  const strength = sheetOf(strict).abilities.find(({ ability }) => ability === "str")!.modifier;
  expect(damage(strict)).toBe(strength + 2);
  expect(damage(e.setValue(e.setValue(strict, "main-hand-weapon", "~:longsword"), "off-hand-weapon", "~:none"))).toBe(strength + 2);
});

test("item weights read each weight text of the content as pounds (ORC-374)", async () => {
  const weights = await itemWeights();
  expect({
    half: weights.get("equipment/mirror-steel"),
    quarter: weights.get("equipment/piton"),
    full: weights.get("equipment/waterskin"),
    // "1½ lb." for a bundle of 20 bolts.
    bolt: weights.get("equipment/crossbow-bolt"),
    dash: weights.has("equipment/sprig-of-mistletoe"),
  }).toEqual({ half: 0.5, quarter: 0.25, full: 5, bolt: 1.5 / 20, dash: false });
});

test("item weights include the SRD weapons, and a magic weapon has the weight of its base weapon (ORC-377)", async () => {
  const weights = await itemWeights();
  expect({
    weapon: weights.get("weapons/longsword"),
    magicWeapon: weights.get("magic-weapons/flame-tongue-longsword"),
    // SRD 5.1 gives the sling no weight.
    sling: weights.has("weapons/sling"),
  }).toEqual({ weapon: 3, magicWeapon: 3, sling: false });
});

test("a key in two lists has the weight of each list: the Potion of Healing is gear with a weight and a magic item with none (ORC-564)", async () => {
  const weights = await itemWeights();
  expect([weights.get("equipment/potion-of-healing"), weights.get("other-magic-items/potion-of-healing")]).toEqual([0.5, undefined]);
});

test("the sheet lists the custom equipment and the custom treasure with the items of the content (ORC-121)", () => {
  const e = engine();
  let entity: StrictEntity = readJson("fighter-1.strict.json");
  const before = sheetOf(entity).equipment;
  entity = addNamedCustomItem(e, entity, "custom-equipment", "New Custom Item", 1).entity;
  entity = changeCustomItem(e, entity, "custom-equipment", 0, { name: "Lucky Coin" });
  entity = changeCustomItem(e, entity, "custom-equipment", 0, { quantity: 2 });
  entity = addNamedCustomItem(e, entity, "custom-equipment", "New Custom Item", 1).entity;
  entity = changeCustomItem(e, entity, "custom-equipment", 1, { name: "  " });
  entity = addNamedCustomItem(e, entity, "custom-equipment", "New Custom Item", 1).entity;
  entity = changeCustomItem(e, entity, "custom-equipment", 2, { name: "Lucky Coin" });
  entity = addNamedCustomItem(e, entity, "custom-treasure", "New Custom Item", 1).entity;
  entity = changeCustomItem(e, entity, "custom-treasure", 0, { name: "Ruby" });

  const { other, treasure } = sheetOf(entity).equipment;
  const custom = (items: typeof other) => items.filter((item) => item.key.startsWith("custom-"));
  const key = expect.any(String);
  expect(custom(other)).toEqual([
    { key, name: "Lucky Coin", quantity: 2, equipped: false },
    { key, name: "Lucky Coin", quantity: 1, equipped: false },
    { key, name: UNNAMED_ITEM, quantity: 1, equipped: false },
  ]);
  // Two items with one name have two keys.
  expect(new Set(other.map((item) => item.key)).size).toBe(other.length);
  expect(custom(treasure)).toEqual([{ key, name: "Ruby", quantity: 1, equipped: false }]);
  // The items of the content stay, and each list is in the order of the names.
  expect(other.filter((item) => !item.key.startsWith("custom-"))).toEqual(before.other);
  expect(other.map((item) => item.name.toLowerCase())).toEqual(other.map((item) => item.name.toLowerCase()).sort((a, b) => a.localeCompare(b)));
  expect(treasure).toHaveLength(before.treasure.length + 1);
});

test("pickedItems: a built item that no list stores, and the rest of the built quantity of a stored item (ORC-506)", () => {
  const entity = readJson("fighter-20.strict.json");
  const [stored] = storedItems(entity, "equipment");
  const q = "orcpub.dnd.e5.character.equipment/quantity";
  const built = { equipment: { [stored.key]: { [q]: stored.quantity + 1 }, mace: { [q]: 2 } } } as unknown as Built2014;
  expect(pickedItems(built, entity, "equipment")).toEqual([
    { key: stored.key, quantity: 1, equipped: false },
    { key: "mace", quantity: 2, equipped: false },
  ]);
  const same = { equipment: { [stored.key]: { [q]: stored.quantity } } } as unknown as Built2014;
  expect(pickedItems(same, entity, "equipment")).toEqual([]);
});
