// The picks with the mark "Removed" (ORC-565, docs/design/character-builder.md "The starting equipment").
import { beforeAll, expect, test } from "vitest";
import { builderSteps, templateShape } from "../engine/builder.ts";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { removeItem, setItemQuantity } from "./item-changes.ts";
import { hasGoneItem, removedPicks } from "./removed-mark.ts";

beforeAll(() => loadEngine());

const content = { homebrew: undefined };
const built = (entity: StrictEntity) => engine().evaluate(entity, content).built;
const select = (entity: StrictEntity, path: string[], key: string) => engine().select(entity, path, key, content) as StrictEntity;
const cleric = () => addFirstClass(engine(), newCharacter(engine()), "cleric", content);
const remove = (entity: StrictEntity, identity: string) => removeItem(engine(), entity, built(entity), identity)!.entity;

const WEAPON = ["class", "cleric", "starting-equipment-cleric-weapon"];
const EXTRA = ["class", "cleric", "starting-equipment-additional-weapon"];
const SIMPLE = [...EXTRA, "simple-weapon", "starting-equipment-simple-weapon"];
const PACK = ["class", "cleric", "starting-equipment-equipment-pack"];
const MACE = "weapons/mace";
const withMace = () => select(cleric(), WEAPON, "mace");

const removedIn = (entity: StrictEntity) => {
  const step = builderSteps(engine().evaluate(entity, content).selections, templateShape(content)).find(({ name }) => name === "Equipment")!;
  return [...removedPicks({ engine: engine(), entity, content }, step.selections)].map((key) => key.split("/").at(-1));
};

test("a pick is removed when the user removed its item or set its quantity to 0", () => {
  expect(removedIn(withMace())).toEqual([]);
  expect(removedIn(remove(withMace(), MACE))).toEqual(["mace"]);
  expect(removedIn(setItemQuantity(engine(), withMace(), MACE, 0))).toEqual(["mace"]);
  expect(removedIn(setItemQuantity(engine(), withMace(), MACE, 2))).toEqual([]);
});

test("a pack is removed only when none of its items is left", () => {
  let entity = select(cleric(), PACK, "explorers-pack");
  const items = Object.keys(built(entity).equipment ?? {});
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
  expect(hasGoneItem(withMace())).toBe(false);
  expect(hasGoneItem(setItemQuantity(engine(), withMace(), MACE, 2))).toBe(false);
  expect(hasGoneItem(setItemQuantity(engine(), withMace(), MACE, 0))).toBe(true);
  expect(hasGoneItem(remove(withMace(), MACE))).toBe(true);
  expect(hasGoneItem(setItemQuantity(engine(), cleric(), "armor/shield", 0))).toBe(true);
});
