// Tests of the list to add from and the writes of an add (ORC-559, docs/design/inventory.md "Add an item", "The custom
// item" and "The identity of an item").
import { expect, test } from "vitest";
import { changed, fighter, inventoryFor, inventoryTestHooks, withCustomItem, withFacts, withItem } from "../components/test-inventory.tsx";
import { withAcPick } from "../components/test-sheet.ts";
import { evaluationOf, type PlayedEntity } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { customItems, storedItem } from "../engine/equipment.ts";
import { characterFile, exportBundle, readCharacterFile } from "../engine/import.ts";
import type { Rec } from "./homebrew-magic-items.ts";
import type { ItemList } from "./identity.ts";
import { homebrewRecords } from "./inventory.ts";
import { type AddRow, addCounts, addedToast, addRows, changeCustom, SEARCH_LIMIT, searchAddRows, TYPE_MORE } from "./item-adds.ts";

inventoryTestHooks();

const rowsFor = (magicItems: Rec[] = []) => {
  const content = { homebrew: undefined, magicItems };
  return addRows(evaluationOf(fighter().entity, content).content, homebrewRecords(content));
};
const rowNamed = (rows: AddRow[], name: string) => rows.find((row) => row.name === name)!;

/** Adds one of an item, as the plus of its row does. */
const add = <T extends PlayedEntity>(character: T, list: ItemList, key: string): T =>
  changed(character, (entity) => engine2014().addInventoryItem(entity, evaluationOf(entity).built, list, key));
const quantityOf = (character: PlayedEntity, identity: string) => inventoryFor(character).items.find((item) => item.identity === identity)?.quantity;
const factsOf = ({ entity }: PlayedEntity, identity: string) => engine2014().itemFactsOf(entity, identity);

const WAND: Rec = {
  "~:orcpub.dnd.e5.magic-items/name": "Wand of Embers",
  "~:orcpub.dnd.e5.magic-items/type": "~:wand",
  "~:orcpub.dnd.e5.magic-items/rarity": "~:rare",
};

test("the four type rows count the rows of the data: one row for each magic item name", () => {
  const counts = addCounts(rowsFor());
  expect(Object.fromEntries(counts)).toEqual({ weapon: 40, armor: 14, "magic-item": 331, gear: 162 });
});

test('"Weapon, +1" is one row with one option for each base item; its Club option is the engine option of the Club', () => {
  const weapon = rowNamed(rowsFor(), "Weapon, +1");
  expect(weapon.options.length).toBeGreaterThan(1);
  const club = weapon.options.find((option) => option.base === "Club")!;
  expect(club).toMatchObject({ list: "magic-weapons" });
  const { content } = evaluationOf(fighter().entity);
  expect(engine2014().findRecord2014(content, "magicItems", club.key)?.baseKey).toBe("club");
});

test("a homebrew magic item with the key of an SRD item gives no second option: the row is the SRD item", () => {
  const own = (name: string, type: string): Rec => ({ ...WAND, "~:orcpub.dnd.e5.magic-items/name": name, "~:orcpub.dnd.e5.magic-items/type": `~:${type}` });
  const rows = rowsFor([own("Wand of Fireballs", "wand")]);
  const wands = rows.filter((row) => row.name === "Wand of Fireballs");
  expect(wands).toEqual([rowNamed(rowsFor(), "Wand of Fireballs")]);
  expect(wands[0]).toMatchObject({ homebrew: false, id: "other-magic-items/wand-of-fireballs" });
  expect(wands[0]!.options).toHaveLength(1);
  // The key names one record, whatever the list, so a homebrew item of another type gives no option.
  const potion = rowsFor([own("Potion of Healing", "armor")]).filter((row) => row.name === "Potion of Healing");
  expect(potion.map((row) => [row.id, row.homebrew])).toEqual([["other-magic-items/potion-of-healing", false]]);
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
  const daggers = add(add(fighter(), "weapons", "dagger"), "weapons", "dagger");
  expect(storedItem(daggers.entity, "weapons", "dagger")).toMatchObject({ quantity: 2, equipped: false });
  expect(storedItem(add(daggers, "magic-armor", "plate-1").entity, "magic-armor", "plate-1")?.equipped).toBe(false);
  // A character with no stored worn pair: the new armor does not become the best pair.
  const bare = changed(withAcPick(fighter()), (entity) => ({ ...entity, selections: entity.selections.filter(({ key }) => key !== "armor") }));
  const worn = evaluationOf(bare.entity).built.wornArmor;
  expect(worn).not.toBe("plate");
  expect(evaluationOf(add(bare, "armor", "plate").entity).built.wornArmor).toBe(worn);
});

test("an add of a stored item that a pick also gives takes 1 more than the row shows", () => {
  const character = withItem(fighter(), "weapons", "handaxe");
  const shown = quantityOf(character, "weapons/handaxe")!;
  expect(quantityOf(add(character, "weapons", "handaxe"), "weapons/handaxe")).toBe(shown + 1);
});

test("an add of an item whose pick the user removed gives a row with the quantity 1", () => {
  const removed = changed(fighter(), (entity) => engine2014().removeInventoryItem(entity, evaluationOf(entity).built.inventory, "weapons/handaxe")!.entity);
  expect(quantityOf(removed, "weapons/handaxe")).toBeUndefined();
  expect(quantityOf(add(removed, "weapons", "handaxe"), "weapons/handaxe")).toBe(1);
});

test("a custom item with its fields: a type change keeps the item, its id and the notes", () => {
  const { character, identity } = withCustomItem(fighter(), { name: "Shrine water", type: "gear", quantity: 3, weight: 0.5, cost: 2, notes: "Blessed." });
  const row = (of: PlayedEntity) => inventoryFor(of).items.find((item) => item.identity === identity);
  expect(row(character)).toMatchObject({ name: "Shrine water", type: "gear", quantity: 3, weight: 0.5, notes: "Blessed." });
  expect(row(character)?.view).toEqual({ custom: "gear", facts: { weight: 0.5, cost: 2, notes: "Blessed." } });
  const moved = changed(character, (entity) =>
    changeCustom(entity, identity, { name: "Shrine water", type: "treasure", quantity: 3, weight: 0.5, notes: "Blessed." }),
  );
  expect(customItems(moved.entity)).toHaveLength(customItems(character.entity).length);
  expect(row(moved)).toMatchObject({ name: "Shrine water", type: "treasure", quantity: 3 });
  expect(row(moved)?.view).toEqual({ custom: "treasure", facts: { weight: 0.5, notes: "Blessed." } });
});

test("a custom item with its name, quantity, notes, weight and cost survives an export and an import", () => {
  const fields = { name: "Shrine water", type: "gear", quantity: 3, weight: 0.5, cost: 2, notes: "^Blessed." } as const;
  const { character, identity } = withCustomItem(withFacts(fighter(), "weapons/handaxe", { notes: "Thrown" }), fields);
  for (const file of [characterFile(character), exportBundle([character], "test")]) {
    const back = readCharacterFile(JSON.stringify(file)).characters[0]!;
    expect(customItems(back.entity)).toEqual(customItems(character.entity));
    for (const id of [identity, "weapons/handaxe"]) expect(factsOf(back, id)).toEqual(factsOf(character, id));
    expect(inventoryFor(back).items.find((item) => item.identity === identity)).toMatchObject({ quantity: 3, weight: 0.5, notes: "^Blessed." });
  }
});
