// The writes to the items of a character (docs/design/inventory.md "Equipped", "Attuned", "An item from a starting
// equipment pick", "Add an item" and "Remove an item").

import { describe, expect, it } from "vitest";
import { MutationError } from "../core/mutations.ts";
import {
  addClass2014,
  addCustomItem,
  addInventoryItem,
  changeCustomItem,
  changeItemFacts,
  contentFor2014,
  type Entity2014,
  type EntityValues2014,
  encumbranceLimits2014,
  equipWornPair,
  evaluate2014,
  forgetLostItems,
  forgetLostWorn2014,
  getRecord2014,
  itemFactsOf2014,
  listRecords2014,
  magicItemFamily2014,
  parseItemIdentity2014,
  removeInventoryItem,
  restoreInventoryItem,
  select2014,
  setInventoryEquipped,
  setInventoryQuantity,
} from "./index.ts";

const content = contentFor2014({});
const built = (entity: Entity2014) => evaluate2014(entity).built;
const rowsOf = (entity: Entity2014) => built(entity).inventory;
const rowOf = (entity: Entity2014, identity: string) => rowsOf(entity).find((row) => row.identity === identity);
const equip = (entity: Entity2014, identity: string, on: boolean) => setInventoryEquipped(entity, { built: built(entity), content }, identity, on);
const quantity = (entity: Entity2014, identity: string, count: number) => setInventoryQuantity(entity, rowsOf(entity), identity, count);
const remove = (entity: Entity2014, identity: string) => {
  const result = removeInventoryItem(entity, rowsOf(entity), identity);
  if (!result) throw new Error(`No item ${identity}`);
  return result;
};
const add = (entity: Entity2014, list: Parameters<typeof addInventoryItem>[2], key: string) => addInventoryItem(entity, built(entity), list, key);

/** A character that stores these items, by list, and these values. */
const holding = (lists: Record<string, Record<string, unknown>>, values?: Partial<EntityValues2014>): Entity2014 => ({
  selections: Object.entries(lists).map(([key, items]) => ({
    key,
    options: Object.entries(items).map(([item, value]) => ({ key: item, value: value as number })),
  })),
  ...(values && { values }),
});

/** A Fighter with a pick of the starting equipment: chain mail. */
const picker = (): Entity2014 => {
  const fighter = addClass2014({ selections: [] }, "fighter");
  const armor = evaluate2014(fighter).selections.find(
    (selection) => selection.tags.includes("starting-equipment") && selection.options.some((option) => option.key === "chain-mail"),
  );
  if (!armor) throw new Error("No armor pick");
  return select2014(fighter, armor.path, "chain-mail");
};
const MAIL = "armor/chain-mail";

describe("the quantity", () => {
  it("is in the value of a stored item, and a change takes its starting mark off", () => {
    const entity = holding({ weapons: { dagger: { quantity: 2, equipped: false, starting: "class" } } });
    const next = quantity(entity, "weapons/dagger", 3);
    expect(next.selections).toEqual([{ key: "weapons", options: [{ key: "dagger", value: { quantity: 3, equipped: false } }] }]);
    expect(next.values).toBeUndefined();
  });

  it("is in the picked facts of an item that a pick gives, and in both for an item that is stored too", () => {
    const given = picker();
    expect(rowOf(given, MAIL)).toMatchObject({ given: true, quantity: 1 });
    const two = quantity(given, MAIL, 2);
    expect([itemFactsOf2014(two, MAIL), rowOf(two, MAIL)?.quantity]).toEqual([{ picked: { quantity: 2 } }, 2]);
    const both = quantity({ ...given, selections: [...given.selections, { key: "armor", options: [{ key: "chain-mail", value: 1 }] }] }, MAIL, 4);
    expect([rowOf(both, MAIL)?.quantity, itemFactsOf2014(both, MAIL)]).toEqual([4, { picked: { quantity: 4 } }]);
  });

  it("sets the total of an item that a stored pack holds too", () => {
    const entity = holding({ equipment: { torch: 3, "explorers-pack": 1 } });
    expect(rowOf(entity, "equipment/torch")).toMatchObject({ quantity: 13, given: true });
    expect(rowOf(quantity(entity, "equipment/torch", 12), "equipment/torch")?.quantity).toBe(12);
  });

  it("refuses a quantity below 0", () => {
    expect(() => quantity(holding({ weapons: { dagger: 1 } }), "weapons/dagger", -1)).toThrow(MutationError);
  });
});

describe("an add", () => {
  it("stores one that is not equipped, and one more of an item that the character has", () => {
    const one = add({ selections: [] }, "weapons", "longsword");
    expect(rowOf(one, "weapons/longsword")).toMatchObject({ quantity: 1, equipped: false });
    expect(rowOf(add(one, "weapons", "longsword"), "weapons/longsword")?.quantity).toBe(2);
    expect(rowOf(add(picker(), "armor", "chain-mail"), MAIL)?.quantity).toBe(2);
  });

  it("stores the best pair first, so that a new armor is not worn", () => {
    const leather = holding({ armor: { leather: 1 } });
    const next = add(leather, "armor", "plate");
    expect([built(next).wornArmor, next.values]).toEqual(["leather", { wornArmor: "leather", wieldedShield: null }]);
  });

  it("brings an item of a pick back that the user removed, with the quantity 1", () => {
    const next = add(remove(picker(), MAIL).entity, "armor", "chain-mail");
    expect(rowOf(next, MAIL)).toMatchObject({ quantity: 1, equipped: false });
  });
});

describe("a remove and its undo", () => {
  it("takes the facts, the worn slot and the attunement of a stored item, and the undo brings them back", () => {
    const entity = holding(
      { armor: { leather: 1, shield: 1 }, "other-magic-items": { "ring-of-protection": { quantity: 1, equipped: true } } },
      {
        wornArmor: "leather",
        wieldedShield: "shield",
        attunedItems: ["ring-of-protection"],
        itemFacts: { "armor/leather": { notes: "Old" }, "armor/shield": { notes: "New" } },
      },
    );
    const armor = remove(entity, "armor/leather");
    expect(armor.entity.values).toMatchObject({ wornArmor: null, wieldedShield: "shield", itemFacts: { "armor/shield": { notes: "New" } } });
    expect(restoreInventoryItem(armor.entity, armor.removed)).toEqual(entity);
    const ring = remove(entity, "other-magic-items/ring-of-protection");
    expect([ring.entity.selections.length, ring.entity.values?.attunedItems]).toEqual([1, []]);
    expect(restoreInventoryItem(ring.entity, ring.removed)).toEqual(entity);
  });

  it("marks an item that the build gives as removed", () => {
    const entity = changeItemFacts(picker(), MAIL, { notes: "Heavy" });
    const { entity: next, removed } = remove(entity, MAIL);
    expect([rowOf(next, MAIL), itemFactsOf2014(next, MAIL)]).toEqual([undefined, { picked: { removed: true } }]);
    expect(restoreInventoryItem(next, removed)).toEqual(entity);
  });

  it("puts a list that the remove emptied back in its place", () => {
    const entity = holding({ armor: { leather: 1 }, weapons: { dagger: 1 }, equipment: { torch: 1 } }, {});
    const { entity: next, removed } = remove(entity, "weapons/dagger");
    expect(restoreInventoryItem(next, removed)).toEqual(entity);
  });

  it("does not bring back an item that is there again", () => {
    const { entity, removed } = remove(holding({ weapons: { dagger: 5 } }), "weapons/dagger");
    expect(rowOf(restoreInventoryItem(add(entity, "weapons", "dagger"), removed), "weapons/dagger")?.quantity).toBe(1);
  });

  it("is null for an item that the character does not have", () => {
    expect([removeInventoryItem({ selections: [] }, [], "weapons/dagger"), removeInventoryItem({ selections: [] }, [], "custom/x")]).toEqual([null, null]);
  });
});

describe("a custom item", () => {
  const OLD = holding(
    {},
    {
      customItems: [
        { name: "Shrine water", quantity: 2, starting: "class", weight: 1 },
        { name: "Shrine water", quantity: 1 },
        { name: "", quantity: 1 },
      ],
    },
  );

  it("keeps its identity when the first write gives it an id", () => {
    const identities = rowsOf(OLD).map((row) => row.identity);
    expect(identities).toEqual(["custom/shrine-water", "custom/shrine-water-2", "custom/item"]);
    const next = changeItemFacts(OLD, "custom/shrine-water-2", { notes: "Second" });
    expect(rowsOf(next).map(({ identity, notes }) => [identity, notes])).toEqual(identities.map((identity, at) => [identity, at === 1 ? "Second" : undefined]));
  });

  it("has the fields and the facts of its form, in place of the weight of an old record", () => {
    const next = changeCustomItem(OLD, "custom/shrine-water", { name: "Holy dew", type: "treasure", quantity: 2 }, { cost: 5 });
    expect(next.values?.customItems?.[0]).toEqual({ id: "shrine-water", type: "treasure", name: "Holy dew", quantity: 2 });
    expect(rowOf(next, "custom/shrine-water")).toMatchObject({ name: "Holy dew", type: "treasure", cost: 5 });
    expect(quantity(OLD, "custom/shrine-water", 2).values?.customItems?.[0]?.starting).toBe("class");
    expect(quantity(OLD, "custom/shrine-water", 3).values?.customItems?.[0]?.starting).toBeUndefined();
  });

  it("is added with a new id, and a remove takes only that item", () => {
    const { entity, identity } = addCustomItem(OLD, { name: "Shrine water", type: "gear", quantity: 1 }, { weight: 2 });
    expect(rowOf(entity, identity)).toMatchObject({ name: "Shrine water", weight: 2 });
    const { entity: next, removed } = remove(entity, "custom/shrine-water");
    expect(rowsOf(next).map((row) => row.identity)).toEqual(["custom/shrine-water-2", "custom/item", identity]);
    expect(restoreInventoryItem(next, removed)).toEqual(entity);
  });
});

describe("equip and attune", () => {
  it("equips a weapon by its flag, and an item of a pick by its facts", () => {
    const entity = holding({ weapons: { dagger: 1 } });
    const off = equip(entity, "weapons/dagger", false);
    expect([rowOf(off.entity, "weapons/dagger")?.equipped, off.replaced]).toEqual([false, null]);
    expect(rowOf(equip(off.entity, "weapons/dagger", true).entity, "weapons/dagger")?.equipped).toBe(true);
  });

  it("puts one armor and one shield on, and names the armor that it replaces", () => {
    const entity = holding({ armor: { leather: 1, hide: 1, shield: 1 } }, { wornArmor: "leather", wieldedShield: null });
    const hide = equip(entity, "armor/hide", true);
    expect([hide.entity.values, hide.replaced]).toEqual([{ wornArmor: "hide", wieldedShield: null }, "armor/leather"]);
    const shield = equip(hide.entity, "armor/shield", true);
    expect([shield.entity.values, shield.replaced]).toEqual([{ wornArmor: "hide", wieldedShield: "shield" }, null]);
    expect(equip(shield.entity, "armor/hide", false).entity.values).toEqual({ wornArmor: null, wieldedShield: "shield" });
    expect(equip(shield.entity, "armor/leather", false).entity).toBe(shield.entity);
    expect(equipWornPair(entity, { built: built(entity), content }, { armor: "hide", shield: "shield" }).replaced).toBe("armor/leather");
  });

  it("attunes by the flag, also past the limit, and the attunement list follows the flags", () => {
    const keys = ["ring-of-protection", "cloak-of-protection", "amulet-of-health", "pearl-of-power"];
    const off = holding({ "other-magic-items": Object.fromEntries(keys.map((key) => [key, { quantity: 1, equipped: false }])) });
    const all = keys.reduce((entity, key) => equip(entity, `other-magic-items/${key}`, true).entity, off);
    expect([built(all).attunedItems, all.values?.attunedItems]).toEqual([keys, keys]);
    const three = equip(all, `other-magic-items/${keys[0]}`, false).entity;
    expect([built(three).attunedItems, three.values?.attunedItems]).toEqual([keys.slice(1), keys.slice(1)]);
  });

  it("brings the attunement list in step with the flags at a change of an item of a pick", () => {
    const RING = { key: "other-magic-items", options: [{ key: "ring-of-protection", value: { quantity: 1, equipped: true } }] };
    const cleric = select2014(addClass2014({ selections: [RING] }, "cleric"), ["class", "cleric", "starting-equipment-cleric-weapon"], "mace");
    const off = equip(cleric, "weapons/mace", false).entity;
    expect([rowOf(off, "weapons/mace")?.equipped, off.values?.attunedItems]).toEqual([false, ["ring-of-protection"]]);
  });

  it("does not equip gear and custom items", () => {
    const { entity, identity } = addCustomItem(holding({ equipment: { torch: 1 } }), { name: "Flag", type: "gear", quantity: 1 });
    expect([equip(entity, "equipment/torch", true).entity, equip(entity, identity, true).entity]).toEqual([entity, entity]);
  });
});

it("forgets what a lost item leaves, but not its notes", () => {
  const entity = holding(
    {},
    {
      wornArmor: "chain-mail",
      wieldedShield: null,
      itemFacts: { [MAIL]: { notes: "Heavy", picked: { quantity: 2 }, consumable: true }, "armor/hide": { consumable: true } },
    },
  );
  expect(forgetLostItems(entity, [MAIL]).values).toEqual({
    wornArmor: null,
    wieldedShield: null,
    itemFacts: { [MAIL]: { notes: "Heavy" }, "armor/hide": { consumable: true } },
  });
  expect(forgetLostItems(entity, ["armor/leather"]).values).toEqual(entity.values);
});

it("gives the slot of a lost armor or shield to the best new one, and keeps the other slot", () => {
  const before = holding({ armor: { "chain-mail": 1, shield: 1 } }, { wornArmor: "chain-mail", wieldedShield: "shield" });
  const change = { before, held: new Set([MAIL, "armor/shield"]), lost: new Set([MAIL]) };
  const after = holding({ armor: { leather: 1, "scale-mail": 1, shield: 1 } }, { wornArmor: "chain-mail", wieldedShield: "shield" });
  expect(forgetLostWorn2014(after, change).values).toMatchObject({ wornArmor: "scale-mail", wieldedShield: "shield" });
  // An armor that the character had already does not take the slot.
  const hadScale = { ...change, held: new Set([...change.held, "armor/scale-mail"]) };
  expect(forgetLostWorn2014(after, hadScale).values).toMatchObject({ wornArmor: "leather", wieldedShield: "shield" });
  const none = holding({ armor: { shield: 1 } }, after.values);
  expect(forgetLostWorn2014(none, change).values).toMatchObject({ wornArmor: null, wieldedShield: "shield" });
  expect(forgetLostWorn2014(after, { ...change, lost: new Set(["armor/leather"]) })).toBe(after);
});

it("reads an identity", () => {
  expect(["other-magic-items/pearl-of-power", "custom/k3f9x2ab", "custom/", "weapons/", "rings/one"].map(parseItemIdentity2014)).toEqual([
    { list: "other-magic-items", key: "pearl-of-power" },
    { id: "k3f9x2ab" },
    null,
    null,
    null,
  ]);
});

it("gives the encumbrance limits of the size", () => {
  expect(encumbranceLimits2014(10, "large")).toEqual({ encumbered: 100, heavilyEncumbered: 200, capacity: 300 });
});

describe("the family of a magic item", () => {
  const familyOf = (key: string) => {
    const record = getRecord2014("magicItems", key);
    if (!record) throw new Error(`No magic item ${key}`);
    return magicItemFamily2014(content, record);
  };

  it("is the name that the book lists", () => {
    expect([familyOf("longsword-1"), familyOf("arrow-2"), familyOf("shield-1"), familyOf("pearl-of-power")]).toEqual([
      { name: "Weapon, +1", base: "Longsword" },
      { name: "Ammunition, +2", base: "Arrow" },
      { name: "Shield +1", base: "Shield" },
      { name: "Pearl of Power" },
    ]);
  });

  it("has no base item in its name", () => {
    const names = new Set(
      listRecords2014("magicItems")
        .map(({ record }) => magicItemFamily2014(content, record))
        .flatMap(({ name, base }) => (base && name.includes(base) ? [name] : [])),
    );
    expect([...names].filter((name) => /, | \+\d$/.test(name))).toEqual(["Shield +1", "Shield +2", "Shield +3"]);
  });
});
