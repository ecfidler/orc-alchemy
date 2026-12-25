// The questions before a change of a starting equipment pick, of the first class and of the background, when items of
// the starting equipment go (ORC-565, docs/design/character-builder.md "The starting equipment"). The changes that are
// lost and the clean-up are in items/starting-picks.test.ts.
import { expect, test } from "vitest";
import { inventoryTestHooks, withFacts, withQuantity } from "../components/test-inventory.tsx";
import type { SavedCharacter } from "./character-2014.ts";
import { type PickChange, planChange, planStartingPick } from "./removed-picks.ts";
import { buildCharacter, withPicks } from "./test-characters.ts";

inventoryTestHooks();

const WEAPON = ["class", "cleric", "starting-equipment-cleric-weapon"];
const EXTRA = ["class", "cleric", "starting-equipment-additional-weapon"];
const SIMPLE = [...EXTRA, "simple-weapon", "starting-equipment-simple-weapon"];
const MACE = "weapons/mace";
/** A character of the class. A Dwarf has the proficiency that the Warhammer needs. */
const first = (classKey: string) => buildCharacter([[classKey, 1]], [[["race"], "dwarf"]]);
const withMace = () => withPicks(first("cleric"), [[WEAPON, "mace"]]);

const HEADINGS: Record<string, string> = { [WEAPON.join()]: "Cleric Weapon", [SIMPLE.join()]: "Simple Weapon", [EXTRA.join()]: "Additional Weapon" };
const input = (character: SavedCharacter) => ({ ...character, content: { homebrew: undefined } });
const planPick = (character: SavedCharacter, path: string[], add: string | null, remove: string[] = []) =>
  planStartingPick(input(character), { kind: "starting-pick", path, remove, add, heading: HEADINGS[path.join()] ?? "Armor" });
const plan = (character: SavedCharacter, change: PickChange) => planChange(input(character), change);
const replaceCleric = (character: SavedCharacter) => plan(character, { kind: "replace-class", from: "cleric", to: "fighter" });

test("a new pick asks when the item of the old pick has a change, with the name of the new pick", () => {
  const character = withQuantity(withMace(), MACE, 2);
  expect(planPick(character, WEAPON, "warhammer").question).toEqual({
    title: "Change Weapon to Warhammer?",
    action: "Change",
    items: [{ identity: MACE, name: "Mace", changes: "Quantity 2" }],
  });
  expect(planPick(character, WEAPON, "none").question?.title).toBe("Change Weapon to None?");
  expect(planPick(withMace(), WEAPON, "warhammer").question).toBeNull();
  expect(planPick(withFacts(withMace(), MACE, { notes: "From the temple" }), WEAPON, "warhammer").question).toBeNull();
});

test("the pick above an open pick asks with its own heading", () => {
  const both = withPicks(first("cleric"), [
    [EXTRA, "simple-weapon"],
    [SIMPLE, "mace"],
  ]);
  expect(planPick(withQuantity(both, MACE, 5), EXTRA, "none").question).toMatchObject({
    title: "Change Additional Weapon to None?",
    items: [{ name: "Mace" }],
  });
});

test("a click that removes a pick asks with the name of the pick", () => {
  // The weapons of a Ranger are the only starting picks of more than one.
  const outer = ["class", "ranger", "starting-equipment-melee-weapon"];
  const path = [...outer, "simple-melee-weapon", "starting-equipment-simple-melee-weapon"];
  const armed = withPicks(first("ranger"), [
    [outer, "simple-melee-weapon"],
    [path, "club"],
    [path, "mace"],
  ]);
  const character = withQuantity(armed, MACE, 2);
  expect(planPick(character, path, null, ["mace"]).question).toMatchObject({
    title: "Remove Mace?",
    action: "Remove",
    items: [{ name: "Mace", changes: "Quantity 2" }],
  });
  expect(planPick(character, path, null, ["club"]).question).toBeNull();
});

const MACE_ROW = { place: "Equipment", selection: "Starting Equipment: Cleric Weapon", picks: ["Mace"] };
const SHIELD_ROW = { place: "Equipment", selection: "Starting equipment", picks: ["Shield"] };

test("a replaced class lists its fixed items under Equipment, beside its picks", () => {
  const character = withFacts(withQuantity(withMace(), MACE, 2), "armor/shield", { notes: "Dented" });
  expect(replaceCleric(character).question).toEqual({ title: "Replace Cleric with Fighter?", action: "Replace", rows: [MACE_ROW, SHIELD_ROW] });
});

test("a fixed item with no change does not ask by itself; one with a change does", () => {
  expect(replaceCleric(first("cleric")).question).toBeNull();
  expect(replaceCleric(withFacts(first("cleric"), "armor/shield", { notes: "Dented" })).question).toEqual({
    title: "Replace Cleric with Fighter?",
    action: "Replace",
    rows: [SHIELD_ROW],
  });
});

test("a fixed item whose quantity the user changed is not in the list", () => {
  expect(replaceCleric(withQuantity(withMace(), "armor/shield", 2)).question?.rows).toEqual([MACE_ROW]);
});

test("a removed class lists its picks and its fixed items", () => {
  expect(plan(withQuantity(withMace(), MACE, 2), { kind: "remove-class", classKey: "cleric" }).question?.rows).toEqual([MACE_ROW, SHIELD_ROW]);
});

test("a change that the engine refuses asks nothing, and apply throws with its message", () => {
  const { question, apply } = planPick(withMace(), ["class", "wizard", "starting-equipment-weapon"], "dagger");
  expect(question).toBeNull();
  expect(apply).toThrow();
});
