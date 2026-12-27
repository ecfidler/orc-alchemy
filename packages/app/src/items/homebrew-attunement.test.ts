// Tests of a homebrew magic item (ORC-557, docs/design/inventory.md "Equip and Attune"): the attunement and
// the shield of its rows, from a record as the store has it.
import { expect, test } from "vitest";
import { MI, magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { fighter, inventoryFor, inventoryTestHooks, withItem as withListItem } from "../components/test-inventory.tsx";
import { evaluationOf, type SavedCharacter } from "../engine/character-2014.ts";
import { engine2014 } from "../engine/engine-2014.ts";
import { equipItem } from "./equipped.ts";
import { homebrewFacts, homebrewOptionKeys, type Rec } from "./homebrew-magic-items.ts";

inventoryTestHooks();

/** A record as the store has it: what the validator of the engine gives. */
function storedItem(name: string, type: string, more: Rec = {}): Rec {
  const { ok, item } = engine2014().validate.magicItem(magicItem(name, type, { [`${MI}rarity`]: "~:rare", ...more }));
  expect(ok).toBe(true);
  return item as Rec;
}
const ATTUNEMENT = { [`${MI}attunement`]: ["~:any"] };
const contentWith = (record: Rec) => ({ homebrew: undefined, magicItems: [record] });
const withItem = (record: Rec, list: string, key: string, on = false) => withListItem(fighter(), list, key, on, contentWith(record));
const inventoryWith = (entity: SavedCharacter, record: Rec) => inventoryFor(entity, [record]);
const rowOf = (entity: SavedCharacter, record: Rec, identity: string) => inventoryWith(entity, record).items.find((item) => item.identity === identity);

test("the checkbox of a homebrew item is Attuned when its record requires attunement, and else Equipped", () => {
  const bound = storedItem("Ember Ring", "ring", ATTUNEMENT);
  const entity = withItem(bound, "other-magic-items", "ember-ring", true);
  const id = "other-magic-items/ember-ring";
  expect(rowOf(entity, bound, id)).toMatchObject({ homebrew: true, control: "Attuned", attuned: true });
  expect(rowOf(entity, storedItem("Ember Ring", "ring"), id)).toMatchObject({ homebrew: true, control: "Equipped", attuned: false });
});

test("the Inventory and the Compendium agree on each form of the attunement; true requires attunement", () => {
  for (const [value, needs] of [
    [true, true],
    [["~:any"], true],
    [["~:wizard"], true],
    [[], false],
    [false, false],
    [undefined, false],
  ]) {
    const record = magicItem("Ember Ring", "ring", value === undefined ? {} : { [`${MI}attunement`]: value });
    const row = rowOf(withItem(record, "other-magic-items", "ember-ring"), record, "other-magic-items/ember-ring");
    expect(row?.control, String(value)).toBe(needs ? "Attuned" : "Equipped");
    expect(homebrewFacts(record).attunement !== undefined, String(value)).toBe(needs);
  }
});

test("the row of each base item of a homebrew weapon has the attunement of the record", () => {
  const record = storedItem("Emberbrand", "weapon", { ...ATTUNEMENT, ...subtypes("longsword", "dagger") });
  const entity = withItem(record, "magic-weapons", "emberbrand-longsword", true);
  expect(rowOf(entity, record, "magic-weapons/emberbrand-longsword")).toMatchObject({ homebrew: true, control: "Attuned", attuned: true });
  expect(inventoryWith(entity, record).attunement.keys).toContain("emberbrand-longsword");
});

test("the SRD item wins over a homebrew item with its key", () => {
  const wand = storedItem("Wand of Fireballs", "wand");
  const entity = withItem(wand, "other-magic-items", "wand-of-fireballs", true);
  expect(rowOf(entity, wand, "other-magic-items/wand-of-fireballs")).toMatchObject({ homebrew: false, control: "Attuned" });
  const potion = storedItem("Potion of Healing", "potion", ATTUNEMENT);
  expect(rowOf(withItem(potion, "other-magic-items", "potion-of-healing", true), potion, "other-magic-items/potion-of-healing")).toMatchObject({
    homebrew: false,
    control: "Equipped",
  });
});

test("a homebrew magic shield that requires attunement goes in the shield of the worn pair", () => {
  const record = storedItem("Ember Ward", "armor", { ...ATTUNEMENT, ...subtypes("shield") });
  const entity = withItem(record, "magic-armor", "ember-ward");
  const inventory = inventoryWith(entity, record);
  const row = inventory.items.find((item) => item.identity === "magic-armor/ember-ward")!;
  expect(row.control).toBe("Attuned");
  const next = equipItem(evaluationOf(entity.entity, contentWith(record)), row.identity, true).entity;
  const items = inventoryWith({ ...entity, entity: next }, record)
    .items.filter((item) => item.equipped)
    .map((item) => item.identity);
  expect(items).toEqual(expect.arrayContaining(["armor/plate", "magic-armor/ember-ward"]));
  expect(items).not.toContain("armor/shield");
});

test("a set of base weapons and of attunements has the facts of a vector", () => {
  const values = { subtypes: ["~:longsword", "~:whip"], attunement: ["~:wizard"] };
  const itemWith = (wrap: (list: string[]) => Rec[string]) =>
    magicItem("Odd Blade", "weapon", Object.fromEntries(Object.entries(values).map(([field, list]) => [`${MI}${field}`, wrap(list)])));
  const vectors = itemWith((list) => list);
  const sets = itemWith((list) => ({ "~#set": list }));
  expect(homebrewFacts(sets)).toEqual(homebrewFacts(vectors));
  expect(homebrewOptionKeys(sets)).toEqual(homebrewOptionKeys(vectors));
  expect(homebrewOptionKeys(sets)).toHaveLength(2);
});
