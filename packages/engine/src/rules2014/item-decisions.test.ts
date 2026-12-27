// The item decisions of docs/design/inventory.md in the 2014 engine (ORC-571): the stored value, equipped, attuned, the
// worn pair, the facts by identity, the custom items, and the items of a starting equipment pick.

import { describe, expect, it } from "vitest";
import type { StrictOption } from "../core/entity.ts";
import { ItemUseCost, ItemUses } from "../format/srd51-schema.ts";
import {
  type Entity2014,
  type EntityValues2014,
  evaluate2014,
  getRecord2014,
  type ItemList2014,
  type ItemValue2014,
  readItemValue2014,
  setAbilityScores,
  setWornPair,
} from "./index.ts";

type Items = Partial<Record<ItemList2014, Record<string, ItemValue2014>>>;

const FIGHTER = ["class", "fighter"];

/** An entity with items. The ability scores are STR 16, DEX 14, and 10 for the others. */
function withItems(items: Items, values: Partial<EntityValues2014> = {}, selections: Entity2014["selections"] = []): Entity2014 {
  const lists = Object.entries(items).map(([key, options]) => ({ key, options: Object.entries(options).map(([item, value]) => ({ key: item, value })) }));
  const entity: Entity2014 = { selections: [...selections, ...lists], values };
  return setAbilityScores(entity, { str: 16, dex: 14, con: 10, int: 10, wis: 10, cha: 10 }, "manual-entry");
}

/** A level 1 Fighter with the choices of the class. */
const fighter = (...choices: { key: string; option: StrictOption }[]): Entity2014["selections"] => [
  { key: FIGHTER[0], options: [{ key: FIGHTER[1], selections: [{ key: "levels", options: [{ key: "level-1" }] }, ...choices] }] },
];

const built = (entity: Entity2014) => evaluate2014(entity).built;
const row = (entity: Entity2014, identity: string) => built(entity).inventory.find((item) => item.identity === identity);
const attack = (entity: Entity2014, key: string) => built(entity).weaponAttacks.find((line) => line.key === key);

describe("the stored item value", () => {
  it("reads a number, and a quantity with or without the flag", () => {
    expect(readItemValue2014(3)).toEqual({ quantity: 3 });
    expect(readItemValue2014({ quantity: 0, equipped: false })).toEqual({ quantity: 0, equipped: false });
    expect(readItemValue2014({ quantity: 2 })).toEqual({ quantity: 2 });
    expect(readItemValue2014(undefined)).toEqual({ quantity: 1 });
    expect(readItemValue2014(-1)).toEqual({ quantity: 1 });
  });

  it("keeps the row of a quantity of 0, with no weight", () => {
    const entity = withItems({ equipment: { crowbar: { quantity: 0 } } });
    expect(row(entity, "equipment/crowbar")?.quantity).toBe(0);
    expect(built(entity).totalWeight).toBe(0);
  });
});

describe("equipped", () => {
  it("gives no attack row for an unequipped weapon, which stays in the inventory", () => {
    const entity = withItems({
      weapons: { longsword: { quantity: 1, equipped: false }, dagger: 2 },
      "magic-weapons": { "longsword-1": { quantity: 1, equipped: false } },
    });
    expect(built(entity).weaponAttacks.map((line) => line.key)).toEqual(["dagger"]);
    expect(row(entity, "weapons/longsword")).toMatchObject({ equipped: false, weight: 3 });
    expect(row(entity, "magic-weapons/longsword-1")).toMatchObject({ equipped: false });
    expect(row(entity, "weapons/dagger")).toMatchObject({ equipped: true, quantity: 2 });
  });

  it("gives no effect of an unequipped magic item, and keeps its weight and uses", () => {
    const resistance = (equipped: boolean) => withItems({ "magic-armor": { "armor-of-resistance-fire-plate": { quantity: 1, equipped } } });
    expect(built(resistance(true)).resistances).toContain("fire");
    expect(built(resistance(false)).resistances).toEqual([]);
    expect(built(resistance(false)).magicItems).toEqual([]);
    expect(built(resistance(false)).totalWeight).toBe(65);

    const eyes = built(withItems({ "other-magic-items": { "eyes-of-charming": { quantity: 1, equipped: false } } }));
    expect(eyes.itemUses.map((entry) => entry.id)).toEqual(["item/other-magic-items/eyes-of-charming"]);
  });

  it("reads the state of an armor and a shield from the worn pair, not from the flag", () => {
    const entity = withItems({
      armor: { plate: { quantity: 1, equipped: false }, hide: { quantity: 1, equipped: true }, shield: { quantity: 1, equipped: false } },
    });
    expect(built(entity)).toMatchObject({ wornArmor: "plate", shield: "shield", armorClass: 20 });
    expect(row(entity, "armor/plate")?.equipped).toBe(true);
    expect(row(entity, "armor/shield")?.equipped).toBe(true);
    expect(row(entity, "armor/hide")?.equipped).toBe(false);
  });
});

describe("no weapon hands", () => {
  const dueling = (values: Partial<EntityValues2014> = {}) =>
    withItems(
      { weapons: { longsword: 1, greatsword: 1, shortsword: 1 }, armor: { shield: 1 } },
      values,
      fighter({ key: "fighting-style", option: { key: "dueling" } }),
    );

  it.each([{}, { offHandWeapon: "shortsword", mainHandWeapon: "longsword" }, { offHandWeapon: "longsword" }])(
    "gives Dueling +2 to each melee weapon that is not two-handed, with %j",
    (values) => {
      expect(attack(dueling(values), "longsword")).toMatchObject({ damage: "1d8+5", versatileDamage: "1d10+3" });
      expect(attack(dueling(values), "shortsword")?.damage).toBe("1d6+5");
      expect(attack(dueling(values), "greatsword")?.damage).toBe("2d6+3");
      expect(attack(dueling(values), "longsword")).not.toHaveProperty("offHandDamage");
      expect(attack(dueling(values), "shortsword")?.offHandDamage).toBe("1d6");
    },
  );
});

describe("attunement", () => {
  const ring = (value: ItemValue2014, attunedItems?: string[]) =>
    built(withItems({ "other-magic-items": { "ring-of-protection": value } }, attunedItems && { attunedItems }));

  it("follows the stored flag, and with no flag the list", () => {
    // 10 + 2 DEX, and +1 from the ring.
    expect(ring({ quantity: 1, equipped: true }, [])).toMatchObject({ armorClass: 13, attunedItems: ["ring-of-protection"] });
    expect(ring({ quantity: 1, equipped: false }, ["ring-of-protection"])).toMatchObject({ armorClass: 12, attunedItems: [] });
    expect(ring(1, ["ring-of-protection"])).toMatchObject({ armorClass: 13, attunedItems: ["ring-of-protection"] });
    expect(ring(1)).toMatchObject({ armorClass: 12, attunedItems: [] });
  });

  it("does not attune an item whose flag is off by its nested selection", () => {
    const option = { key: "ring-of-protection", value: { quantity: 1, equipped: false }, selections: [{ key: "attuned", option: { key: "yes" } }] };
    expect(built({ selections: [{ key: "other-magic-items", options: [option] }] }).attunedItems).toEqual([]);
  });

  it("uses a weapon and an armor with no flag only when the attunement list has them", () => {
    const items = { "magic-weapons": { "berserker-axe": 1 }, "magic-armor": { "armor-of-resistance-acid-padded": 1 } } satisfies Items;
    const off = built(withItems(items));
    expect(off).toMatchObject({ weaponAttacks: [], wornArmor: null, armorClass: 12, magicItems: [], resistances: [] });
    expect(off.inventory.map((item) => item.equipped)).toEqual([false, false]);
    expect(off.armorClassOptions.map((option) => option.armor)).toContain("armor-of-resistance-acid-padded");
    const on = built(withItems(items, { attunedItems: ["berserker-axe", "armor-of-resistance-acid-padded"] }));
    expect(on).toMatchObject({
      weaponAttacks: [{ key: "berserker-axe" }],
      wornArmor: "armor-of-resistance-acid-padded",
      armorClass: 13,
      resistances: ["acid"],
    });
    expect(on.inventory.map((item) => item.equipped)).toEqual([true, true]);
  });

  it("puts the named items first, and has no limit", () => {
    const on = { quantity: 1, equipped: true };
    const entity = withItems(
      { "other-magic-items": { "cloak-of-protection": on, "ring-of-protection": on, "amulet-of-health": on, "ioun-stone-protection-": on } },
      { attunedItems: ["ioun-stone-protection-", "amulet-of-health"] },
    );
    const evaluation = evaluate2014(entity);
    expect(evaluation.built.attunedItems).toEqual(["ioun-stone-protection-", "amulet-of-health", "cloak-of-protection", "ring-of-protection"]);
    expect(evaluation.built.armorClass).toBe(15);
    expect(evaluation.problems).toEqual([]);
  });

  it("reports a prerequisite that an item attuned by its flag does not meet, and applies the item", () => {
    const evaluation = evaluate2014(withItems({ "magic-weapons": { "staff-of-the-magi": { quantity: 1, equipped: true } } }));
    expect(evaluation.built.spellAttackBonus).toBe(2);
    expect(evaluation.problems).toMatchObject([{ kind: "prerequisite", path: ["magic-weapons", "staff-of-the-magi"] }]);
  });
});

describe("the worn pair", () => {
  const armor = { armor: { hide: 1, plate: 1, shield: 1 } } satisfies Items;
  const pairOf = (items: Items, values: Partial<EntityValues2014> = {}) => {
    const { wornArmor, shield, armorClass } = built(withItems(items, values));
    return [wornArmor, shield, armorClass];
  };

  it("is the stored pair, where a missing slot is nothing", () => {
    expect(pairOf(armor, { wornArmor: "hide", acPick: { armor: "plate", shield: null } })).toEqual(["hide", null, 14]);
    expect(pairOf(armor, { wieldedShield: "shield" })).toEqual([null, "shield", 14]);
    expect(pairOf(armor, { wornArmor: null })).toEqual([null, null, 12]);
  });

  it("is the AC pick when it names an option, else the best pair", () => {
    expect(pairOf(armor, { acPick: { armor: "hide", shield: "shield" } })).toEqual(["hide", "shield", 16]);
    expect(pairOf(armor, { acPick: { armor: "leather", shield: null } })).toEqual(["plate", "shield", 20]);
    expect(pairOf(armor)).toEqual(["plate", "shield", 20]);
    // Leather gives 11 + 2, more than 12 for no armor. Padded gives the same 11 + 2: the first option wins.
    expect(pairOf({ armor: { padded: 1, leather: 1 } })).toEqual(["padded", null, 13]);
  });

  it("is the armor on a tie with no armor", () => {
    // Leather gives 11 + 2, and the Unarmored Defense of the Monk gives 10 + 2 + 1.
    const monk = withItems({ armor: { leather: 1 } }, {}, [
      { key: "class", options: [{ key: "monk", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
    ]);
    const wise = setAbilityScores(monk, { str: 10, dex: 14, con: 10, int: 10, wis: 12, cha: 10 }, "manual-entry");
    expect(built(wise).armorClassOptions.filter((option) => option.ac === 13).length).toBeGreaterThan(1);
    expect(built(wise).wornArmor).toBe("leather");
  });

  it("leaves out a magic shield whose flag is off, which stays an AC option", () => {
    const items = { ...armor, "magic-armor": { "shield-1": { quantity: 1, equipped: false } } } satisfies Items;
    expect(pairOf(items)).toEqual(["plate", "shield", 20]);
    expect(pairOf(items, { acPick: { armor: "plate", shield: "shield-1" } })).toEqual(["plate", "shield", 20]);
    expect(pairOf(items, { wornArmor: "plate", wieldedShield: "shield-1" })).toEqual(["plate", null, 18]);
    expect(built(withItems(items)).armorClassOptions).toContainEqual(expect.objectContaining({ armor: "plate", shield: "shield-1", ac: 21 }));
    expect(row(withItems(items), "magic-armor/shield-1")?.equipped).toBe(false);
  });
});

describe("a pick of an AC option", () => {
  const pairOf = (entity: Entity2014) => {
    const { wornArmor, shield } = built(entity);
    return [wornArmor, shield];
  };
  const flagsOf = (entity: Entity2014) => built(entity).inventory.map(({ identity, equipped }) => [identity, equipped]);

  it("wears the pair, removes the old AC pick, and keeps the items: Unarmored Defense with a Chain Shirt", () => {
    const barbarian: Entity2014["selections"] = [
      { key: "class", options: [{ key: "barbarian", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
    ];
    const entity = withItems({ armor: { "chain-shirt": 1 } }, { acPick: { armor: "chain-shirt", shield: null } }, barbarian);
    const option = built(entity).armorClassOptions.find(({ armor }) => armor === null);
    if (!option) throw new Error("No Unarmored Defense");
    const unarmored = setWornPair(entity, option);
    expect(unarmored.values).toEqual({ ...entity.values, wornArmor: null, wieldedShield: null, acPick: undefined });
    expect(built(unarmored)).toMatchObject({ wornArmor: null, armorClass: option.ac });
    expect(flagsOf(unarmored)).toEqual([["armor/chain-shirt", false]]);
    expect(pairOf(setWornPair(unarmored, { armor: "chain-shirt", shield: null }))).toEqual(["chain-shirt", null]);
  });

  it("equips and attunes the magic armor of the pair, and takes the others off", () => {
    const magic = { "armor-of-resistance-acid-padded": 1, "shield-1": { quantity: 2, equipped: true } };
    const entity = withItems({ armor: { hide: 1, shield: 1 }, "magic-armor": magic }, { wornArmor: "hide", wieldedShield: "shield-1" });
    expect(pairOf(entity)).toEqual(["hide", "shield-1"]);
    const next = setWornPair(entity, { armor: "armor-of-resistance-acid-padded", shield: "shield" });
    expect(pairOf(next)).toEqual(["armor-of-resistance-acid-padded", "shield"]);
    expect(built(next).attunedItems).toEqual(["armor-of-resistance-acid-padded"]);
    expect(Object.fromEntries(flagsOf(next))).toEqual({
      "armor/hide": false,
      "armor/shield": true,
      "magic-armor/armor-of-resistance-acid-padded": true,
      "magic-armor/shield-1": false,
    });
  });

  it("changes only the equipped flags of the stored items", () => {
    const magic = { "armor-of-resistance-acid-padded": { quantity: 1, starting: "class" as const }, "shield-1": { quantity: 2, equipped: true } };
    const entity = withItems({ armor: { hide: 1 }, "magic-armor": magic }, { wieldedShield: "shield-1" });
    const next = setWornPair(entity, { armor: "armor-of-resistance-acid-padded", shield: null });
    const equipped = {
      "armor-of-resistance-acid-padded": { quantity: 1, starting: "class" as const, equipped: true },
      "shield-1": { quantity: 2, equipped: false },
    };
    const expected = withItems({ armor: { hide: 1 }, "magic-armor": equipped });
    expect(next).toEqual({ ...expected, values: { ...entity.values, wornArmor: "armor-of-resistance-acid-padded", wieldedShield: null } });
  });
});

describe("the facts by identity", () => {
  it("replaces the uses as a whole, with the defaults, and passes the notes to the row", () => {
    const facts = (uses: object) =>
      withItems({ "other-magic-items": { "wand-of-web": 1 } }, { itemFacts: { "other-magic-items/wand-of-web": { notes: "Sticky", uses } } });
    expect(built(facts({ amount: 5 })).itemUses).toMatchObject([
      { source: "manual", uses: { unit: "use", amount: 5, recharge: "none", recover: "all" }, optionIds: [] },
    ]);
    expect(row(facts({ amount: 5 }), "other-magic-items/wand-of-web")?.notes).toBe("Sticky");
    const options = built(
      facts({
        options: [
          { name: "Web", cost: "choice" },
          { name: "Net", uses: { amount: 0 } },
        ],
      }),
    ).itemUses[0];
    expect(options?.uses).toEqual({
      options: [
        { name: "Web", cost: "chosen" },
        { name: "Net", uses: { amount: 0, recharge: "none", recover: "all" } },
      ],
    });
    // Uses by hand with no part take the uses away.
    expect(built(facts({})).itemUses).toEqual([]);
  });

  it("reads the keys of the character record, and the plain names win", () => {
    const record: Partial<EntityValues2014> = {
      "orc-alchemy.items/facts": { "equipment/crowbar": { consumable: true } },
      "orc-alchemy.items/size": "large",
      "orc-alchemy.items/variant-encumbrance": true,
    };
    const fromRecord = built(withItems({ equipment: { crowbar: 1 } }, record));
    expect(fromRecord).toMatchObject({ carryingCapacity: 480, variantEncumbrance: true });
    expect(fromRecord.itemUses).toMatchObject([{ id: "item/equipment/crowbar", consumed: true, source: "manual" }]);
    const plain = { carryingSizeOverride: "medium", variantEncumbrance: false, itemFacts: { "equipment/crowbar": { consumable: false } } } as const;
    const both = built(withItems({ equipment: { crowbar: 1 } }, { ...record, ...plain }));
    expect(both).toMatchObject({ carryingCapacity: 240, variantEncumbrance: false, itemUses: [] });
  });

  it("reads a weight and a cost for a custom item only", () => {
    const entity = withItems(
      { equipment: { crowbar: 1 } },
      {
        customItems: [{ id: "k3f9x2ab", type: "treasure", name: "Idol", quantity: 2 }],
        itemFacts: { "equipment/crowbar": { weight: 100, cost: 9 }, "custom/k3f9x2ab": { weight: 1.5, cost: 20 } },
      },
    );
    expect(row(entity, "custom/k3f9x2ab")).toMatchObject({ type: "treasure", weight: 1.5, cost: 20, quantity: 2 });
    expect(row(entity, "equipment/crowbar")).not.toHaveProperty("cost");
    expect(built(entity).totalWeight).toBe(8);
  });

  it("keeps the facts of two custom items of one name apart", () => {
    const water = { name: "Shrine water", quantity: 1 };
    const entity = withItems(
      {},
      {
        customItems: [{ ...water, id: "aaaaaaaa" }, { ...water, id: "bbbbbbbb" }, water, { ...water, consumed: true }, { ...water, consumed: true }],
        itemFacts: {
          "custom/aaaaaaaa": { notes: "Cold", consumable: true },
          "custom/bbbbbbbb": { notes: "Warm", uses: { amount: 2 } },
          "custom/shrine-water": { notes: "None" },
        },
      },
    );
    expect(built(entity).inventory.map((item) => item.notes)).toEqual(["Cold", "Warm", undefined, undefined, undefined]);
    expect(built(entity).itemUses.map((entry) => entry.id)).toEqual([
      "item/custom/aaaaaaaa",
      "item/custom/bbbbbbbb",
      "item/custom/shrine-water-2",
      "item/custom/shrine-water-3",
    ]);
  });

  it("keeps the Potion of healing of the gear and of the magic items apart", () => {
    const entity = withItems(
      { equipment: { "potion-of-healing": 3 }, "other-magic-items": { "potion-of-healing": 1 } },
      { itemFacts: { "other-magic-items/potion-of-healing": { notes: "Red" } } },
    );
    expect(built(entity).itemUses.map((entry) => entry.id)).toEqual(["item/equipment/potion-of-healing", "item/other-magic-items/potion-of-healing"]);
    expect(row(entity, "equipment/potion-of-healing")).toMatchObject({ quantity: 3 });
    expect(row(entity, "equipment/potion-of-healing")).not.toHaveProperty("notes");
    expect(row(entity, "other-magic-items/potion-of-healing")).toMatchObject({ quantity: 1, notes: "Red" });
  });

  it("gives the spent ids of the app", () => {
    const entity = withItems(
      { "magic-weapons": { "staff-of-fire": 1 } },
      {
        customItems: [{ id: "k3f9x2ab", name: "Lamp", quantity: 1 }],
        itemFacts: { "custom/k3f9x2ab": { uses: { options: [{ name: "Genie's Wish (minor)", uses: { amount: 1 } }] } } },
      },
    );
    const ids = built(entity).itemUses.map(({ id, optionIds }) => [id, ...optionIds]);
    expect(ids).toEqual([
      ["item/custom/k3f9x2ab", "item/custom/k3f9x2ab/genies-wish-minor-"],
      [
        "item/magic-weapons/staff-of-fire",
        "item/magic-weapons/staff-of-fire/burning-hands",
        "item/magic-weapons/staff-of-fire/fireball",
        "item/magic-weapons/staff-of-fire/wall-of-fire",
      ],
    ]);
  });
});

describe("the items of a starting equipment pick", () => {
  const ARMOR_PICK = { key: "starting-equipment-armor", option: { key: "chain-mail" } };
  const HANDAXES = { key: "starting-equipment-additional-weapons", option: { key: "two-handaxes" } };
  const picks = (itemFacts: EntityValues2014["itemFacts"], items: Items = {}) => withItems(items, { itemFacts }, fighter(ARMOR_PICK, HANDAXES));

  it("has the chain mail and the handaxes of the picks", () => {
    expect(evaluate2014(picks({})).problems).toEqual([]);
    expect(row(picks({}), "armor/chain-mail")).toMatchObject({ starting: "pick", equipped: true, quantity: 1 });
    expect(row(picks({}), "weapons/handaxe")).toMatchObject({ starting: "pick", equipped: true, quantity: 2 });
    expect(built(picks({})).totalWeight).toBe(59);
  });

  it("changes the quantity and the equipped state", () => {
    const entity = picks({ "weapons/handaxe": { picked: { quantity: 5, equipped: false } } });
    expect(row(entity, "weapons/handaxe")).toMatchObject({ quantity: 5, equipped: false });
    expect(built(entity).weaponAttacks).toEqual([]);
    expect(built(entity).totalWeight).toBe(65);
  });

  it("removes an armor and a weapon from each list and the worn pair", () => {
    const removed = { picked: { removed: true } };
    const entity = picks({ "armor/chain-mail": removed, "weapons/handaxe": removed });
    expect(built(entity)).toMatchObject({ inventory: [], weapons: [], weaponAttacks: [], carriedArmors: [], wornArmor: null, armorClass: 12, totalWeight: 0 });
    expect(built(entity).armorClassOptions.map((option) => option.armor)).toEqual([null]);
    const worn = built({ ...entity, values: { ...entity.values, wornArmor: "chain-mail" } });
    expect(worn).toMatchObject({ wornArmor: null, armorClass: 12 });
  });

  it("does not change a stored item with the same list and key", () => {
    const facts = { "weapons/longsword": { picked: { quantity: 9, equipped: false, removed: true } }, "armor/hide": { picked: { removed: true } } };
    const entity = withItems({ weapons: { longsword: 1 }, armor: { hide: 1 } }, { itemFacts: facts });
    expect(row(entity, "weapons/longsword")).toMatchObject({ quantity: 1, equipped: true });
    expect(built(entity)).toMatchObject({ wornArmor: "hide", armorClass: 14 });
  });

  it("makes one row of a stored item and a pick, with the quantity of the later one or of the picked facts", () => {
    const stored = { weapons: { handaxe: { quantity: 7, equipped: false } } } satisfies Items;
    const one = picks({}, stored);
    expect(built(one).inventory.filter((item) => item.key === "handaxe")).toMatchObject([{ quantity: 7, equipped: false }]);
    expect(attack(one, "handaxe")).toBeUndefined();
    const removed = picks({ "weapons/handaxe": { picked: { quantity: 1, removed: true } } }, stored);
    expect(row(removed, "weapons/handaxe")).toMatchObject({ quantity: 1, equipped: false });
  });

  it.each([
    ["before", { torch: 3, "explorers-pack": 1 }],
    ["after", { "explorers-pack": 1, torch: 3 }],
  ])("adds the contents of a stored pack to an item stored %s it", (_, equipment) => {
    const torches = (items: Record<string, ItemValue2014>) => row(withItems({ equipment: items }), "equipment/torch");
    expect(torches(equipment)).toMatchObject({ quantity: 13, weight: 1 });
    expect(torches({ "explorers-pack": 1 })?.quantity).toBe(10);
    const weight = (items: Record<string, ItemValue2014>) => built(withItems({ equipment: items })).totalWeight;
    expect(weight(equipment) - weight({ "explorers-pack": 1 })).toBe(3);
    const picked = withItems({ equipment }, { itemFacts: { "equipment/torch": { picked: { quantity: 5 } } } });
    expect(row(picked, "equipment/torch")?.quantity).toBe(5);
  });
});

describe("the content", () => {
  it("accepts an amount of 0, uses with only options, and the cost of the app", () => {
    expect(ItemUses.safeParse({ unit: "charge", amount: 0, recharge: "dawn", recover: 0 }).success).toBe(true);
    expect(ItemUses.safeParse({ options: [{ name: "Wish", uses: { amount: 0, recharge: "none", recover: 0 } }] }).success).toBe(true);
    expect(ItemUses.safeParse({ unit: "charge", recharge: "dawn", recover: "all" }).success).toBe(false);
    expect(ItemUses.safeParse({ amount: 3 }).success).toBe(false);
    expect(ItemUseCost.parse("choice")).toBe("chosen");
  });

  it("names the vestments of the Acolyte, with the key of the old app", () => {
    expect(getRecord2014("equipment", "vestements")?.name).toBe("Vestments");
  });
});
