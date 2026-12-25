// The items of a starting equipment pick, of the first class and of the background when it changes (ORC-565,
// docs/design/character-builder.md "The starting equipment", inventory.md "An item from a starting equipment pick"):
// the changes that are lost, and the clean-up after the change. The questions of the builder are in
// engine/starting-pick-questions.test.ts.
import { expect, test } from "vitest";
import { changed, inventoryTestHooks, withFacts, withItem, withQuantity, withWorn } from "../components/test-inventory.tsx";
import { evaluationOf, type PlayedEntity, type SavedCharacter } from "../engine/character-2014.ts";
import type { Content } from "../engine/engine.ts";
import { type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { storedItems } from "../engine/equipment.ts";
import { buildCharacter, withPicks } from "../engine/test-characters.ts";
import { withSpent } from "../engine/test-play.ts";
import { lostFixedItems, lostPickItems, withoutLostItems } from "./starting-picks.ts";

inventoryTestHooks();

const inventoryOf = ({ entity }: PlayedEntity) => evaluationOf(entity).built.inventory;
const weaponsOf = (character: PlayedEntity) => inventoryOf(character).flatMap((row) => (row.list === "weapons" ? [row.key] : []));
const factsOf = ({ entity }: PlayedEntity, identity: string) => engine2014().itemFactsOf(entity, identity);
const select = <T extends PlayedEntity>(character: T, path: string[], key: string, content?: Content) => withPicks(character, [[path, key]], content);
/** A character of the class. A Dwarf has the proficiency that the Warhammer needs. */
const first = (classKey: string) => buildCharacter([[classKey, 1]], [[["race"], "dwarf"]]);

const WEAPON = ["class", "cleric", "starting-equipment-cleric-weapon"];
const EXTRA = ["class", "cleric", "starting-equipment-additional-weapon"];
const SIMPLE = [...EXTRA, "simple-weapon", "starting-equipment-simple-weapon"];
const ARMOR = ["class", "cleric", "starting-equipment-armor"];
const MACE = "weapons/mace";
const withMace = () => select(first("cleric"), WEAPON, "mace");

/** A change of the picks: the items whose changes are lost, and the character after the clean-up. */
function change(before: SavedCharacter, apply: (entity: Entity2014) => Entity2014, kept?: Entity2014) {
  const after = apply(before.entity);
  const fixed = lostFixedItems(before, after);
  const { entity, play = before.play } = withoutLostItems({ before, after, ...(kept && { kept }) }, fixed);
  return { lost: lostPickItems({ before, after }), fixed, character: { ...before, entity, play } };
}
const pick = (before: SavedCharacter, path: string[], key: string) => change(before, (entity) => engine2014().select(entity, path, key));
const unpick = (before: SavedCharacter, path: string[], key: string) => change(before, (entity) => engine2014().removeOption(entity, path, key));
const remove = (character: SavedCharacter, identity: string) =>
  changed(character, (entity) => engine2014().removeInventoryItem(entity, inventoryOf(character), identity)!.entity);

test("a new pick loses the new quantity of the item of the old pick, and the item comes back with quantity 1", () => {
  const { lost, character } = pick(withQuantity(withMace(), MACE, 2), WEAPON, "warhammer");
  expect(lost).toEqual([{ identity: MACE, name: "Mace", changes: "Quantity 2" }]);
  expect(weaponsOf(character)).toEqual(["warhammer"]);
  expect(factsOf(character, MACE)).toEqual({});
  const back = select(character, WEAPON, "mace");
  expect(factsOf(back, MACE)).toEqual({});
  expect(inventoryOf(back).find((row) => row.identity === MACE)?.quantity).toBe(1);
});

test("the changes of an item: quantity, not equipped, interactivity by hand and the spent uses in their unit", () => {
  let entity = withFacts(withQuantity(withMace(), MACE, 2), MACE, { uses: { amount: 3, unit: "charge", options: [{ name: "Smite", uses: { amount: 1 } }] } });
  entity = changed(entity, (now) => engine2014().setInventoryEquipped(now, evaluationOf(now), MACE, false).entity);
  const spent = withSpent(entity, [`item/${MACE}`, 2], [`item/${MACE}/smite`, 1], ["item/weapons/warhammer", 1], ["other", 4]);
  const { lost, character } = pick(spent, WEAPON, "warhammer");
  expect(lost[0]?.changes).toBe("Quantity 2, not equipped, interactivity set by hand, 2 charges spent, 1 use spent");
  expect(character.play.spent).toEqual({ "item/weapons/warhammer": 1, other: 4 });
  // Consumable by hand is a change too, and goes.
  const consumable = pick(withFacts(withMace(), MACE, { consumable: true }), WEAPON, "warhammer");
  expect(consumable.lost[0]?.changes).toBe("Interactivity set by hand");
  expect(factsOf(consumable.character, MACE)).toEqual({});
});

test("an item that the user removed is a change, and it is there again when its pick comes back", () => {
  const { lost, character } = pick(remove(withMace(), MACE), WEAPON, "warhammer");
  expect(lost).toEqual([{ identity: MACE, name: "Mace", changes: "Removed" }]);
  expect(weaponsOf(select(character, WEAPON, "mace"))).toEqual(["mace"]);
});

test("the notes alone are no change, are not in the list, and stay in the record", () => {
  const noted = withFacts(withMace(), MACE, { notes: "From the temple" });
  const quiet = pick(noted, WEAPON, "warhammer");
  expect(quiet.lost).toEqual([]);
  expect(factsOf(quiet.character, MACE)).toEqual({ notes: "From the temple" });
  const asked = pick(withQuantity(noted, MACE, 2), WEAPON, "warhammer");
  expect(asked.lost[0]?.changes).toBe("Quantity 2");
  expect(factsOf(asked.character, MACE)).toEqual({ notes: "From the temple" });
});

test("a pick whose item has no change loses nothing; a quantity set back to the quantity of the pick is no change", () => {
  const character = withMace();
  const plain = pick(character, WEAPON, "warhammer");
  expect(plain.lost).toEqual([]);
  expect(plain.character).toEqual(select(character, WEAPON, "warhammer"));
  const back = pick(withQuantity(withQuantity(character, MACE, 2), MACE, 1), WEAPON, "warhammer");
  expect(back.lost).toEqual([]);
  expect(factsOf(back.character, MACE)).toEqual({});
});

test("an item that another pick still gives is not lost and keeps its changes; the pick above it loses it", () => {
  const both = select(select(withMace(), EXTRA, "simple-weapon"), SIMPLE, "mace");
  const { lost, character } = pick(withQuantity(both, MACE, 5), WEAPON, "warhammer");
  expect(lost).toEqual([]);
  expect(factsOf(character, MACE).picked).toEqual({ quantity: 5 });
  // The change of "Simple Weapon" to None takes the weapon under it.
  expect(pick(character, EXTRA, "none").lost).toMatchObject([{ name: "Mace" }]);
});

test("a pick that goes loses the changes of its item only", () => {
  // The weapons of a Ranger are the only starting picks of more than one.
  const outer = ["class", "ranger", "starting-equipment-melee-weapon"];
  const path = [...outer, "simple-melee-weapon", "starting-equipment-simple-melee-weapon"];
  const armed = withPicks(first("ranger"), [
    [outer, "simple-melee-weapon"],
    [path, "club"],
    [path, "mace"],
  ]);
  const entity = withQuantity(armed, MACE, 2);
  const { lost, character } = unpick(entity, path, "mace");
  expect(lost).toMatchObject([{ name: "Mace", changes: "Quantity 2" }]);
  expect(weaponsOf(character)).not.toContain("mace");
  expect(unpick(entity, path, "club").lost).toEqual([]);
});

test("a lost armor goes out of the stored worn pair: the new armor takes its place, and with none the slot is empty", () => {
  const entity = withWorn(select(first("cleric"), ARMOR, "leather"), { armor: "leather", shield: "shield" });
  // The best pair has the Leather too, so it is not a change of the user.
  const scale = pick(entity, ARMOR, "scale-mail");
  expect(scale.lost).toEqual([]);
  expect(evaluationOf(scale.character.entity).built).toMatchObject({ wornArmor: "scale-mail", shield: "shield" });
  const none = pick(entity, ARMOR, "none").character;
  expect(none.entity.values).toMatchObject({ wornArmor: null, wieldedShield: "shield" });
});

test("an armor that the user put on in place of the best one is a change", () => {
  const held = withItem(select(first("cleric"), ARMOR, "leather"), "armor", "plate");
  const entity = withWorn(held, { armor: "leather", shield: "shield" });
  expect(pick(entity, ARMOR, "scale-mail").lost).toEqual([{ identity: "armor/leather", name: "Leather", changes: "Equipped" }]);
});

// The first class and the background.

const replaceClass = (before: SavedCharacter, to: string) => {
  const { removeOption, replaceClass } = engine2014();
  const paths = evaluationOf(before.entity).selections.filter((selection) => selection.tags.includes("starting-equipment"));
  const kept = paths.reduce((entity, { actualPath, selected }) => selected.reduce((next, key) => removeOption(next, actualPath, key), entity), before.entity);
  return change(before, (entity) => replaceClass(entity, "cleric", to), kept);
};

test("a replaced class loses its fixed items with all their facts, and the changes of its picks; the notes of a pick stay", () => {
  const noted = withFacts(withFacts(withQuantity(withMace(), MACE, 2), MACE, { notes: "Mine" }), "armor/shield", { notes: "Dented" });
  const { fixed, character } = replaceClass(noted, "fighter");
  expect(fixed).toEqual([{ identity: "armor/shield", name: "Shield", changed: true }]);
  expect(storedItems(character.entity, "armor")).toEqual([]);
  expect(factsOf(character, MACE)).toEqual({ notes: "Mine" });
  expect(factsOf(character, "armor/shield")).toEqual({});
  expect(replaceClass(first("cleric"), "fighter").fixed).toEqual([{ identity: "armor/shield", name: "Shield", changed: false }]);
});

test("a fixed item whose quantity the user changed stays, and is not in the list", () => {
  const { fixed, character } = replaceClass(withQuantity(withMace(), "armor/shield", 2), "fighter");
  expect(fixed).toEqual([]);
  expect(storedItems(character.entity, "armor")).toEqual([{ key: "shield", quantity: 2, equipped: true, starting: false }]);
});

test("a changed item of a pick of the old class does not act on the same item of the new class", () => {
  // The Leather of a Cleric is a pick, and the Leather of a Rogue is a fixed item.
  const { character } = replaceClass(withQuantity(select(first("cleric"), ARMOR, "leather"), "armor/leather", 3), "rogue");
  expect(storedItems(character.entity, "armor")).toEqual([{ key: "leather", quantity: 1, equipped: true, starting: true }]);
  expect(factsOf(character, "armor/leather")).toEqual({});
});

test("a removed class loses the changes of its picks", () => {
  const { character } = change(withQuantity(withMace(), MACE, 2), (entity) => engine2014().removeClass(entity, "cleric"));
  expect(factsOf(character, MACE)).toEqual({});
  expect(weaponsOf(character)).toEqual([]);
});

test("a replaced background loses its fixed items, with the quantity and the name of a coin", () => {
  const hermit = { "~:key": "~:hermit", "~:name": "Hermit", "~:option-pack": "Test" };
  const content = { homebrew: { Test: { "~:orcpub.dnd.e5/backgrounds": { "~:hermit": hermit } } } };
  const acolyte = { ...select(first("cleric"), ["background"], "acolyte"), content };
  const after = select(acolyte, ["background"], "hermit", content).entity;
  expect(lostFixedItems(acolyte, after).map((item) => item.name)).toEqual(expect.arrayContaining(["15 gp", "Incense ×5"]));
});
