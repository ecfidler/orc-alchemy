// The change of a starting equipment pick, of the first class and of the background (ORC-565,
// docs/design/character-builder.md "The starting equipment", inventory.md "An item from a starting equipment pick"):
// the question with the changes that are lost, and the clean-up after the change.
import { beforeAll, expect, test } from "vitest";
import { engine, loadEngine, type StrictEntity } from "../engine/engine.ts";
import { hand, storedItems, writeWornPair } from "../engine/equipment.ts";
import { addFirstClass, newCharacter } from "../engine/new-character.ts";
import { type PickChange, planChange, planStartingPick } from "../engine/removed-picks.ts";
import { setSpentCounts, spentCounts } from "../engine/spent.ts";
import { wornPair } from "./equipped.ts";
import { changeItemFacts, itemFacts, setItemFacts } from "./facts.ts";
import { removeItem, setItemNotes, setItemQuantity } from "./item-changes.ts";

beforeAll(() => loadEngine());

const content = { homebrew: undefined };
const input = (entity: StrictEntity) => ({ engine: engine(), entity, content });
const built = (entity: StrictEntity) => engine().evaluate(entity, content).built;
const select = (entity: StrictEntity, path: string[], key: string) => engine().select(entity, path, key, content) as StrictEntity;
const first = (classKey: string) => addFirstClass(engine(), newCharacter(engine()), classKey, content);

const WEAPON = ["class", "cleric", "starting-equipment-cleric-weapon"];
const EXTRA = ["class", "cleric", "starting-equipment-additional-weapon"];
const SIMPLE = [...EXTRA, "simple-weapon", "starting-equipment-simple-weapon"];
const ARMOR = ["class", "cleric", "starting-equipment-armor"];
const MACE = "weapons/mace";
const withMace = () => select(first("cleric"), WEAPON, "mace");

const HEADINGS: Record<string, string> = { [WEAPON.join()]: "Cleric Weapon", [SIMPLE.join()]: "Simple Weapon", [EXTRA.join()]: "Additional Weapon" };
const planPick = (entity: StrictEntity, path: string[], add: string | null, remove: string[] = []) =>
  planStartingPick(input(entity), { kind: "starting-pick", path, remove, add, heading: HEADINGS[path.join()] ?? "Armor" });
const plan = (entity: StrictEntity, change: PickChange) => planChange(input(entity), change);
const replaceClass = (entity: StrictEntity, from: string, to: string) => plan(entity, { kind: "replace-class", from, to });
const remove = (entity: StrictEntity, identity: string) => removeItem(engine(), entity, built(entity), identity)!.entity;

test("a new pick asks when the item of the old pick has a new quantity; the changes go, and the item comes back with quantity 1", () => {
  const entity = setItemQuantity(engine(), withMace(), MACE, 2);
  const { question, apply } = planPick(entity, WEAPON, "warhammer");
  expect(question).toEqual({
    title: "Change Weapon to Warhammer?",
    action: "Change",
    items: [{ identity: MACE, name: "Mace", changes: "Quantity 2" }],
  });
  const next = apply();
  expect(Object.keys(built(next).weapons ?? {})).toEqual(["warhammer"]);
  expect(itemFacts(next, MACE)).toEqual({});
  expect(itemFacts(select(next, WEAPON, "mace"), MACE)).toEqual({});
  expect(planPick(entity, WEAPON, "none").question?.title).toBe("Change Weapon to None?");
});

test("the question names each change: quantity, not equipped, interactivity by hand and the spent uses in their unit", () => {
  const e = engine();
  let entity = setItemFacts(e, withMace(), MACE, {
    picked: { quantity: 2, equipped: false },
    uses: { amount: 3, unit: "charge", options: [{ name: "Smite", uses: { amount: 1 } }] },
  });
  entity = setSpentCounts(e, entity, new Map(Object.entries({ [`item/${MACE}`]: 2, [`item/${MACE}/smite`]: 1, "item/weapons/warhammer": 1, other: 4 })));
  const { question, apply } = planPick(entity, WEAPON, "warhammer");
  expect(question?.items[0]?.changes).toBe("Quantity 2, not equipped, interactivity set by hand, 2 charges spent, 1 use spent");
  expect(Object.fromEntries(spentCounts(apply()))).toEqual({ "item/weapons/warhammer": 1, other: 4 });
  // Consumable by hand is a change too, and goes.
  const consumable = planPick(changeItemFacts(e, withMace(), MACE, { consumable: true }), WEAPON, "warhammer");
  expect(consumable.question?.items[0]?.changes).toBe("Interactivity set by hand");
  expect(itemFacts(consumable.apply(), MACE)).toEqual({});
});

test("an item that the user removed is a change, and it is there again when its pick comes back", () => {
  const { question, apply } = planPick(remove(withMace(), MACE), WEAPON, "warhammer");
  expect(question?.items).toEqual([{ identity: MACE, name: "Mace", changes: "Removed" }]);
  expect(itemFacts(select(apply(), WEAPON, "mace"), MACE)).toEqual({});
});

test("the notes alone ask nothing, are not in the list, and stay in the record", () => {
  const e = engine();
  const noted = setItemNotes(e, withMace(), MACE, "From the temple");
  const quiet = planPick(noted, WEAPON, "warhammer");
  expect(quiet.question).toBeNull();
  expect(itemFacts(quiet.apply(), MACE)).toEqual({ notes: "From the temple" });
  const asked = planPick(setItemQuantity(e, noted, MACE, 2), WEAPON, "warhammer");
  expect(asked.question?.items[0]?.changes).toBe("Quantity 2");
  expect(itemFacts(asked.apply(), MACE)).toEqual({ notes: "From the temple" });
});

test("a pick whose item has no change asks nothing; a quantity set back to the quantity of the pick is no change", () => {
  const entity = withMace();
  const { question, apply } = planPick(entity, WEAPON, "warhammer");
  expect(question).toBeNull();
  expect(apply()).toEqual(select(entity, WEAPON, "warhammer"));
  const back = planPick(setItemQuantity(engine(), setItemQuantity(engine(), entity, MACE, 2), MACE, 1), WEAPON, "warhammer");
  expect(back.question).toBeNull();
  expect(itemFacts(back.apply(), MACE)).toEqual({});
});

test("an item that another pick still gives is not lost and keeps its changes; the pick above it loses it", () => {
  let entity = select(select(withMace(), EXTRA, "simple-weapon"), SIMPLE, "mace");
  entity = setItemQuantity(engine(), entity, MACE, 5);
  const { question, apply } = planPick(entity, WEAPON, "warhammer");
  expect(question).toBeNull();
  expect(itemFacts(apply(), MACE).picked).toEqual({ quantity: 5 });
  // The change of "Simple Weapon" to None takes the weapon under it.
  expect(planPick(apply(), EXTRA, "none").question).toMatchObject({ title: "Change Additional Weapon to None?", items: [{ name: "Mace" }] });
});

test("a click that removes a pick asks with the name of the pick", () => {
  // The weapons of a Ranger are the only starting picks of more than one.
  const outer = ["class", "ranger", "starting-equipment-melee-weapon"];
  const path = [...outer, "simple-melee-weapon", "starting-equipment-simple-melee-weapon"];
  let entity = select(select(select(first("ranger"), outer, "simple-melee-weapon"), path, "club"), path, "mace");
  entity = setItemQuantity(engine(), entity, MACE, 2);
  const { question, apply } = planPick(entity, path, null, ["mace"]);
  expect(question).toMatchObject({ title: "Remove Mace?", action: "Remove", items: [{ name: "Mace", changes: "Quantity 2" }] });
  expect(built(apply()).weapons).not.toHaveProperty("mace");
  expect(planPick(entity, path, null, ["club"]).question).toBeNull();
});

test("a lost armor goes out of the stored worn pair: the new armor takes its place, and with none the slot is empty", () => {
  const entity = writeWornPair(engine(), select(first("cleric"), ARMOR, "chain-mail"), { armor: "chain-mail", shield: "shield" });
  // The best pair has the Chain mail too, so it is not a change of the user.
  const scale = planPick(entity, ARMOR, "scale-mail");
  expect(scale.question).toBeNull();
  expect(wornPair(scale.apply(), built(scale.apply()))).toMatchObject({ armor: "scale-mail", shield: "shield" });
  const none = planPick(entity, ARMOR, "none").apply();
  expect([hand(none, "worn-armor"), hand(none, "wielded-shield")]).toEqual(["none", "shield"]);
});

test("an armor that the user put on in place of the best one is a change", () => {
  const e = engine();
  let entity = select(first("cleric"), ARMOR, "leather");
  entity = writeWornPair(e, e.addInventoryItem(entity, "armor", "plate"), { armor: "leather", shield: "shield" });
  expect(planPick(entity, ARMOR, "scale-mail").question?.items).toEqual([{ identity: "armor/leather", name: "Leather", changes: "Equipped" }]);
});

// The first class and the background.

test("a replaced class lists its fixed items under Equipment, beside its picks, and the changes of its picks go", () => {
  const e = engine();
  let entity = setItemQuantity(e, withMace(), MACE, 2);
  entity = setItemNotes(e, setItemNotes(e, entity, MACE, "Mine"), "armor/shield", "Dented");
  const { question, apply } = replaceClass(entity, "cleric", "fighter");
  expect(question).toEqual({
    title: "Replace Cleric with Fighter?",
    action: "Replace",
    rows: [
      { place: "Equipment", selection: "Starting Equipment: Cleric Weapon", picks: ["Mace"] },
      { place: "Equipment", selection: "Starting equipment", picks: ["Shield"] },
    ],
  });
  const next = apply();
  expect(storedItems(next, "armor")).toEqual([]);
  // The notes of the item of a pick stay; a fixed item goes with all its facts.
  expect(itemFacts(next, MACE)).toEqual({ notes: "Mine" });
  expect(itemFacts(next, "armor/shield")).toEqual({});
});

test("a fixed item with no change does not ask by itself; one with a change does", () => {
  const e = engine();
  const cleric = first("cleric");
  expect(replaceClass(cleric, "cleric", "fighter").question).toBeNull();
  const noted = setItemNotes(e, cleric, "armor/shield", "Dented");
  expect(replaceClass(noted, "cleric", "fighter").question).toEqual({
    title: "Replace Cleric with Fighter?",
    action: "Replace",
    rows: [{ place: "Equipment", selection: "Starting equipment", picks: ["Shield"] }],
  });
});

test("a fixed item whose quantity the user changed stays, and is not in the list", () => {
  const entity = setItemQuantity(engine(), withMace(), "armor/shield", 2);
  const { question, apply } = replaceClass(entity, "cleric", "fighter");
  expect(question?.rows).toEqual([{ place: "Equipment", selection: "Starting Equipment: Cleric Weapon", picks: ["Mace"] }]);
  expect(storedItems(apply(), "armor")).toEqual([{ key: "shield", quantity: 2, equipped: true }]);
});

test("a changed item of a pick of the old class does not act on the same item of the new class", () => {
  // The Leather of a Cleric is a pick, and the Leather of a Rogue is a fixed item.
  const entity = setItemQuantity(engine(), select(first("cleric"), ARMOR, "leather"), "armor/leather", 3);
  const next = replaceClass(entity, "cleric", "rogue").apply();
  expect(storedItems(next, "armor")).toEqual([{ key: "leather", quantity: 1, equipped: true, starting: true }]);
  expect(itemFacts(next, "armor/leather")).toEqual({});
});

test("a removed class loses the changes of its picks; its fixed items stay, as the engine leaves them", () => {
  const entity = setItemQuantity(engine(), withMace(), MACE, 2);
  const { question, apply } = plan(entity, { kind: "remove-class", classKey: "cleric" });
  expect(question?.rows).toEqual([{ place: "Equipment", selection: "Starting Equipment: Cleric Weapon", picks: ["Mace"] }]);
  expect(itemFacts(apply(), MACE)).toEqual({});
  expect(storedItems(apply(), "armor")).toHaveLength(1);
});

test("a change that the engine refuses asks nothing, and apply throws with its message", () => {
  const { question, apply } = planPick(withMace(), ["class", "wizard", "starting-equipment-weapon"], "dagger");
  expect(question).toBeNull();
  expect(apply).toThrow();
});
