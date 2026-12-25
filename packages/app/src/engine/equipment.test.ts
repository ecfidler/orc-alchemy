import { expect, test } from "vitest";
import { changed, fighter, inventoryTestHooks, withCustomItem, withItem, withLeftOutWand, withWorn } from "../components/test-inventory.tsx";
import { expectedOf } from "../components/test-sheet.ts";
import { evaluationOf, type SavedCharacter } from "./character-2014.ts";
import { engine2014 } from "./engine-2014.ts";
import { customItems, storedItem, storedItems } from "./equipment.ts";
import { sheetOf } from "./sheet.ts";
import { UNNAMED_ITEM } from "./sheet-text.ts";
import { fromStrict, strictCharacter, strictEntity, withOldValues } from "./test-characters.ts";

inventoryTestHooks();

const LISTS = ["armor", "magic-weapons", "other-magic-items"];
/** fighter-20 without its armor, magic items, worn pair and attunement: as it is before the Equipment step. */
const unequipped = (): SavedCharacter =>
  changed(fighter(), ({ selections, values = {} }) => {
    const { wornArmor: _armor, wieldedShield: _shield, attunedItems: _attuned, ...others } = values;
    return { selections: selections.filter(({ key }) => !LISTS.includes(key)), values: others };
  });

test("fighter-20 equipped from scratch by the builder's calls builds as the fixture", () => {
  const { addInventoryItem, setInventoryEquipped } = engine2014();
  const add = (character: SavedCharacter, list: "armor" | "magic-weapons" | "other-magic-items", key: string) =>
    changed(character, (entity) => addInventoryItem(entity, evaluationOf(entity).built, list, key));
  const equip = (character: SavedCharacter, identity: string) =>
    changed(character, (entity) => setInventoryEquipped(entity, evaluationOf(entity), identity, true).entity);
  let character = add(add(add(unequipped(), "armor", "plate"), "magic-weapons", "longsword-1"), "other-magic-items", "amulet-of-health");
  character = withWorn(character, { armor: "plate", shield: "shield" });
  character = equip(equip(character, "magic-weapons/longsword-1"), "other-magic-items/amulet-of-health");

  // The order of the two item lists is the order of the adds.
  const { inventory, magicItems, ...built } = evaluationOf(character.entity).built;
  const { inventory: expectedInventory, magicItems: expectedMagic, ...expected } = evaluationOf(fighter().entity).built;
  expect(built).toEqual(expected);
  expect([...magicItems].sort()).toEqual([...expectedMagic].sort());
  const byIdentity = (rows: typeof inventory) => new Map(rows.map((row) => [row.identity, row]));
  expect(byIdentity(inventory)).toEqual(byIdentity(expectedInventory));

  // The values that the old engine gives.
  const golden = expectedOf("fighter-20");
  const sheet = sheetOf(character);
  expect(sheet.maxHitPoints).toBe(golden["max-hit-points"]);
  expect([sheet.armorClass, sheet.maxHitPoints]).toEqual([20, 204]);
  expect(sheet.weaponAttacks.find((w) => w.key === "longsword-1")).toMatchObject({ name: "Longsword +1", attackBonus: 12, damageModifier: 6 });
});

test("the stored items: the quantity, the flag and the starting mark; an item with no flag is equipped", () => {
  const { entity } = fighter();
  expect(storedItem(entity, "equipment", "clothes-common")).toEqual({ key: "clothes-common", quantity: 1, equipped: true, starting: true });
  expect(storedItem(entity, "equipment", "abacus")).toBeUndefined();
  // An item that only a pick gives is not stored.
  expect(storedItems(entity, "weapons")).toEqual([]);
  expect(storedItem(withItem(fighter(), "weapons", "dagger").entity, "weapons", "dagger")).toEqual({
    key: "dagger",
    quantity: 1,
    equipped: false,
    starting: false,
  });
});

test("the writes of a stored item need no content: a magic item whose homebrew content is off keeps its quantity field (ORC-565)", () => {
  const { entity } = withLeftOutWand(fighter());
  const identity = "other-magic-items/wand-of-embers";
  const { inventory } = evaluationOf(entity).built;
  const { removeInventoryItem, restoreInventoryItem, setInventoryQuantity } = engine2014();
  const written = setInventoryQuantity(entity, inventory, identity, 3);
  expect(storedItem(written, "other-magic-items", "wand-of-embers")?.quantity).toBe(3);
  const { entity: without, removed } = removeInventoryItem(written, inventory, identity)!;
  expect(storedItem(without, "other-magic-items", "wand-of-embers")).toBeUndefined();
  expect(restoreInventoryItem(without, removed)).toEqual(written);
});

test("Dueling gives fighter-5 its +2 damage, with the stored hands of the old app or without them (ORC-571)", () => {
  const HANDS = ["main-hand-weapon", "off-hand-weapon"].map((key) => `orcpub.dnd.e5.character/${key}`);
  const withHands = (...hands: (string | undefined)[]) =>
    fromStrict(withOldValues(strictEntity("fighter-5"), Object.fromEntries(HANDS.map((key, at) => [key, hands[at]]))));
  const damage = (character: SavedCharacter) => sheetOf(character).weaponAttacks.find((w) => w.key === "longsword")!.damageModifier;
  const strength = sheetOf(withHands()).abilities.find(({ ability }) => ability === "str")!.modifier;
  expect(damage(withHands())).toBe(strength + 2);
  expect(damage(withHands("~:longsword", "~:none"))).toBe(strength + 2);
});

test("the sheet lists the custom equipment and the custom treasure with the items of the content (ORC-121)", () => {
  const before = sheetOf(strictCharacter("fighter-1")).equipment;
  let character = strictCharacter("fighter-1");
  for (const [name, type, quantity] of [
    ["Lucky Coin", "gear", 2],
    ["  ", "gear", 1],
    ["Lucky Coin", "gear", 1],
    ["Ruby", "treasure", 1],
  ] as const)
    character = withCustomItem(character, { name, type, quantity }).character;
  expect(customItems(character.entity)).toHaveLength(4);

  const { other, treasure } = sheetOf(character).equipment;
  const isCustom = (item: (typeof other)[number]) => item.key.startsWith("custom");
  const key = expect.any(String);
  const custom = (items: typeof other) => items.filter(isCustom).sort((a, b) => a.name.localeCompare(b.name) || b.quantity - a.quantity);
  expect(custom(other)).toMatchObject([
    { key, name: "Lucky Coin", quantity: 2 },
    { key, name: "Lucky Coin", quantity: 1 },
    { key, name: UNNAMED_ITEM, quantity: 1 },
  ]);
  // Two items with one name have two keys.
  expect(new Set(other.map((item) => item.key)).size).toBe(other.length);
  expect(custom(treasure)).toMatchObject([{ key, name: "Ruby", quantity: 1 }]);
  // The items of the content stay, and each list is in the order of the names.
  expect(other.filter((item) => !isCustom(item))).toEqual(before.other);
  expect(other.map((item) => item.name.toLowerCase())).toEqual(other.map((item) => item.name.toLowerCase()).sort((a, b) => a.localeCompare(b)));
  expect(treasure).toHaveLength(before.treasure.length + 1);
});
