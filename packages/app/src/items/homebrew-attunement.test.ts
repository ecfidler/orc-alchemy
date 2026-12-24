// Tests of the info of a homebrew magic item (ORC-557, docs/design/inventory.md "Equip and Attune"): the attunement and
// the shield of its rows, from a record as the store has it.
import { expect, test } from "vitest";
import { MI, magicItem, subtypes } from "../compendium/test-magic-items.ts";
import { fighter, inventoryFor, inventoryTestHooks, withItem } from "../components/test-inventory.tsx";
import { engine, type StrictEntity } from "../engine/engine.ts";
import { itemInfo } from "./equipped.ts";
import { equipInventoryItem } from "./inventory.ts";
import { needsAttunement, type Rec } from "./item-lines.ts";

inventoryTestHooks();

/** A record as the store has it: what the validator of the engine gives. */
function storedItem(name: string, type: string, more: Rec = {}): Rec {
  const { ok, item } = engine().validate.magicItem(magicItem(name, type, { [`${MI}rarity`]: "~:rare", ...more }));
  expect(ok).toBe(true);
  return item as Rec;
}
const ATTUNEMENT = { [`${MI}attunement`]: ["~:any"] };
const inventoryWith = (entity: StrictEntity, record: Rec) => inventoryFor(entity, undefined, [record]);
const rowOf = (entity: StrictEntity, record: Rec, identity: string) => inventoryWith(entity, record).items.find((item) => item.identity === identity);

test("the checkbox of a homebrew item is Attuned when its record requires attunement, and else Equipped", () => {
  const entity = withItem(fighter(), "other-magic-items", "ember-ring", true);
  const id = "other-magic-items/ember-ring";
  expect(rowOf(entity, storedItem("Ember Ring", "ring", ATTUNEMENT), id)).toMatchObject({ homebrew: true, control: "Attuned", attuned: true });
  expect(rowOf(entity, storedItem("Ember Ring", "ring"), id)).toMatchObject({ homebrew: true, control: "Equipped", attuned: false });
});

test("itemInfo and the Compendium agree on each form of the attunement; true requires attunement", () => {
  for (const [value, needs] of [
    [true, true],
    [["~:any"], true],
    [["~:wizard"], true],
    [[], false],
    [false, false],
    [undefined, false],
  ]) {
    const record = magicItem("Ember Ring", "ring", { [`${MI}attunement`]: value });
    expect(itemInfo(record).attunement, String(value)).toBe(needs);
    expect(needsAttunement(record), String(value)).toBe(needs);
  }
});

test("the row of each base item of a homebrew weapon has the attunement of the record", () => {
  const record = storedItem("Emberbrand", "weapon", { ...ATTUNEMENT, ...subtypes("longsword", "dagger") });
  const entity = withItem(fighter(), "magic-weapons", "emberbrand-longsword", true);
  expect(rowOf(entity, record, "magic-weapons/emberbrand-longsword")).toMatchObject({ homebrew: true, control: "Attuned", attuned: true });
  expect(inventoryWith(entity, record).attunement.keys).toContain("emberbrand-longsword");
});

test("the SRD item wins over a homebrew item with its key", () => {
  const entity = withItem(fighter(), "other-magic-items", "wand-of-fireballs", true);
  const id = "other-magic-items/wand-of-fireballs";
  expect(rowOf(entity, storedItem("Wand of Fireballs", "wand"), id)).toMatchObject({ homebrew: false, control: "Attuned" });
  const potion = withItem(fighter(), "other-magic-items", "potion-of-healing", true);
  expect(rowOf(potion, storedItem("Potion of Healing", "potion", ATTUNEMENT), "other-magic-items/potion-of-healing")).toMatchObject({
    homebrew: false,
    control: "Equipped",
  });
});

test("a homebrew magic shield that requires attunement goes in the shield of the worn pair", () => {
  const record = storedItem("Ember Ward", "armor", { ...ATTUNEMENT, ...subtypes("shield") });
  const entity = withItem(fighter(), "magic-armor", "ember-ward");
  const inventory = inventoryWith(entity, record);
  const row = inventory.items.find((item) => item.identity === "magic-armor/ember-ward")!;
  expect(row.control).toBe("Attuned");
  const ctx = { entity, built: engine().evaluate(entity, { homebrew: undefined, magicItems: [record] }).built, info: inventory.info };
  const next = equipInventoryItem(engine(), ctx, inventory, row, true)!.entity;
  const items = inventoryWith(next, record)
    .items.filter((item) => item.equipped)
    .map((item) => item.identity);
  expect(items).toEqual(expect.arrayContaining(["armor/plate", "magic-armor/ember-ward"]));
  expect(items).not.toContain("armor/shield");
});
