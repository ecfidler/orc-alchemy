// The picks with the mark "Removed" (ORC-565, docs/design/character-builder.md "The starting equipment").
import { expect, test } from "vitest";
import { changed, inventoryTestHooks, withQuantity } from "../components/test-inventory.tsx";
import { evaluationOf, type PlayedEntity } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { buildCharacter, withPicks } from "../engine/test-characters.ts";
import { hasGoneItem, removedPicks } from "./removed-mark.ts";

inventoryTestHooks();

const cleric = () => buildCharacter([["cleric", 1]]);
const select = <T extends PlayedEntity>(character: T, path: string[], key: string) => withPicks(character, [[path, key]]);
const inventoryOf = ({ entity }: PlayedEntity) => evaluationOf(entity).built.inventory;
const remove = <T extends PlayedEntity>(character: T, identity: string) =>
  changed(character, (entity) => engine2014().removeInventoryItem(entity, inventoryOf(character), identity)!.entity);

const WEAPON = ["class", "cleric", "starting-equipment-cleric-weapon"];
const EXTRA = ["class", "cleric", "starting-equipment-additional-weapon"];
const SIMPLE = [...EXTRA, "simple-weapon", "starting-equipment-simple-weapon"];
const PACK = ["class", "cleric", "starting-equipment-equipment-pack"];
const MACE = "weapons/mace";
const withMace = () => select(cleric(), WEAPON, "mace");

const removedIn = ({ entity }: PlayedEntity) => [...removedPicks(entity)].map((key) => key.split("/").at(-1));

test("a pick is removed when the user removed its item or set its quantity to 0", () => {
  expect(removedIn(withMace())).toEqual([]);
  expect(removedIn(remove(withMace(), MACE))).toEqual(["mace"]);
  expect(removedIn(withQuantity(withMace(), MACE, 0))).toEqual(["mace"]);
  expect(removedIn(withQuantity(withMace(), MACE, 2))).toEqual([]);
});

test("a pack is removed only when none of its items is left", () => {
  let entity = select(cleric(), PACK, "explorers-pack");
  const items = inventoryOf(entity).flatMap((row) => (row.list === "equipment" && !row.isPackContainer ? [row.key] : []));
  expect(items.length).toBeGreaterThan(3);
  for (const key of items.slice(1)) entity = remove(entity, `equipment/${key}`);
  expect(removedIn(entity)).toEqual([]);
  expect(removedIn(remove(entity, `equipment/${items[0]}`))).toEqual(["explorers-pack"]);
});

test("the mark is on the pick that gives the item: the weapon, not 'Simple Weapon' above it", () => {
  const entity = select(select(cleric(), EXTRA, "simple-weapon"), SIMPLE, "club");
  expect(removedIn(remove(entity, "weapons/club"))).toEqual(["club"]);
  // Two picks of one item: the Inventory has one row, thus the two have the mark.
  const two = select(select(withMace(), EXTRA, "simple-weapon"), SIMPLE, "mace");
  expect(removedIn(remove(two, MACE))).toHaveLength(2);
});

test("hasGoneItem is true only for a removed item or a quantity of 0", () => {
  expect(hasGoneItem(withMace().entity)).toBe(false);
  expect(hasGoneItem(withQuantity(withMace(), MACE, 2).entity)).toBe(false);
  expect(hasGoneItem(withQuantity(withMace(), MACE, 0).entity)).toBe(true);
  expect(hasGoneItem(remove(withMace(), MACE).entity)).toBe(true);
  expect(hasGoneItem(withQuantity(cleric(), "armor/shield", 0).entity)).toBe(true);
});
