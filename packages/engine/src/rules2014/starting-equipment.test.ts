// The fixed starting equipment and the coins, which the mutations store one time (ORC-619, docs/design/2014-engine.md
// "Entity lifecycle and tree mutations"). The old engine gives the expected items.

import { emptyCharacter as emptyDmv, select as selectDmv, setClass as setClassDmv } from "@pubdoor/dmv";
import { describe, expect, it } from "vitest";
import { transitToEntity2014 } from "../../scripts/diff-transit.ts";
import { chosenOptions, optionsAt } from "../core/entity.ts";
import { MutationError } from "../core/mutations.ts";
import {
  addClass2014,
  deselect2014,
  type Entity2014,
  evaluate2014,
  listRecords2014,
  previewChange2014,
  removeClass2014,
  replaceClass2014,
  select2014,
  setClassLevel2014,
  setCoins,
  setItemQuantity,
  setValue2014,
  subtractCoins,
} from "./index.ts";
import { ITEM_LISTS_2014 } from "./item-types.ts";
import { setAbilityScores } from "./template.ts";

const EMPTY: Entity2014 = { selections: [] };

/** The stored items by identity. */
const itemsOf = (entity: Entity2014) =>
  Object.fromEntries(
    entity.selections
      .filter((selection) => (ITEM_LISTS_2014 as readonly string[]).includes(selection.key))
      .flatMap((selection) => chosenOptions(selection).map((option) => [`${selection.key}/${option.key}`, option.value])),
  );

const built = (entity: Entity2014) => evaluate2014(entity).built;
const deselectItem = (entity: Entity2014, list: string, key: string): Entity2014 => ({
  ...entity,
  selections: entity.selections.map((s) => (s.key === list ? { key: list, options: chosenOptions(s).filter((o) => o.key !== key) } : s)),
});

describe("the items of the first class and the background", () => {
  it.each(listRecords2014("classes").map(({ key }) => key))("stores the fixed items of a %s as the old engine does", (key) => {
    // The empty character of the old engine is a barbarian, and it refuses a change to the same class.
    const old = key === "barbarian" ? emptyDmv() : setClassDmv(emptyDmv(), 0, key);
    expect(itemsOf(addClass2014(EMPTY, key))).toEqual(itemsOf(transitToEntity2014(old)));
  });

  it("stores the items and the coins of the Acolyte as the old engine does", () => {
    const old = transitToEntity2014(selectDmv(setClassDmv(emptyDmv(), 0, "fighter"), ["background"], "acolyte"));
    const entity = select2014(EMPTY, ["background"], "acolyte");
    expect(itemsOf(entity)).toEqual(itemsOf(old));
    expect(itemsOf(entity)).toMatchObject({ "treasure/gp": { quantity: 15, starting: "background" }, "equipment/incense": { quantity: 5 } });
  });

  it("gives the items of the next class when the first class goes", () => {
    let entity = addClass2014(EMPTY, "fighter");
    entity = { ...entity, selections: [{ key: "class", options: [...chosenOptions(entity.selections[0]), { key: "rogue", selections: [] }] }] };
    expect(itemsOf(entity)).toEqual({});
    expect(itemsOf(removeClass2014(entity, "fighter"))).toMatchObject({
      "armor/leather": { quantity: 1, equipped: true, starting: "class" },
      "weapons/dagger": { quantity: 2, equipped: true, starting: "class" },
      "equipment/thieves-tools": { quantity: 1 },
    });
  });

  it("stores nothing for a class that is not the first, and for a new level", () => {
    const wizard = addClass2014(EMPTY, "wizard");
    const second = { ...wizard, selections: wizard.selections.map((s) => (s.key === "class" ? { ...s, options: [...chosenOptions(s), { key: "monk" }] } : s)) };
    expect(itemsOf(removeClass2014(second, "monk"))).toEqual(itemsOf(wizard));
    expect(itemsOf(setClassLevel2014(wizard, "wizard", 5))).toEqual(itemsOf(wizard));
  });

  it("does not add an item that the character has", () => {
    const entity = select2014(EMPTY, ["weapons"], "dagger", undefined, { quantity: 7, equipped: false });
    expect(itemsOf(addClass2014(entity, "bard"))).toMatchObject({ "weapons/dagger": { quantity: 7, equipped: false }, "armor/leather": { quantity: 1 } });
  });
});

describe("a build", () => {
  it("adds no fixed item and no coin", () => {
    const bare: Entity2014 = {
      selections: [
        { key: "background", option: { key: "acolyte" } },
        { key: "class", options: [{ key: "rogue", selections: [{ key: "levels", options: [{ key: "level-1" }] }] }] },
      ],
    };
    expect(built(bare).inventory).toEqual([]);
    expect(built(bare).coins.gp).toBe(0);
  });

  it("keeps a removed starting item away, and marks the others", () => {
    const rogue = addClass2014(EMPTY, "rogue");
    expect(built(rogue).inventory.map((row) => [row.identity, row.quantity, row.starting])).toEqual([
      ["armor/leather", 1, "class"],
      ["weapons/dagger", 2, "class"],
      ["equipment/thieves-tools", 1, "class"],
    ]);
    const without = deselectItem(rogue, "weapons", "dagger");
    expect(built(without).inventory.map((row) => row.key)).toEqual(["leather", "thieves-tools"]);
    expect(built(setClassLevel2014(without, "rogue", 2)).inventory.map((row) => row.key)).toEqual(["leather", "thieves-tools"]);
  });

  it("lets the user spend the coins of the background", () => {
    const acolyte = select2014(EMPTY, ["background"], "acolyte");
    const spent = subtractCoins(acolyte, { gp: 15 });
    expect(built(spent).coins.gp).toBe(0);
    expect(() => subtractCoins(acolyte, { gp: 16 })).toThrow(MutationError);
  });
});

describe("a change of the class or the background", () => {
  it("keeps an item whose quantity the user changed, and takes the others away", () => {
    const rogue = setItemQuantity(addClass2014(EMPTY, "rogue"), "weapons", "dagger", 3);
    expect(itemsOf(rogue)["weapons/dagger"]).toEqual({ quantity: 3, equipped: true });
    const fighter = replaceClass2014(rogue, "rogue", "fighter");
    expect(itemsOf(fighter)).toEqual({ "weapons/dagger": { quantity: 3, equipped: true } });
  });

  it("keeps the mark for the same quantity, and refuses a wrong one", () => {
    const rogue = addClass2014(EMPTY, "rogue");
    expect(itemsOf(setItemQuantity(rogue, "weapons", "dagger", 2))).toEqual(itemsOf(rogue));
    expect(() => setItemQuantity(rogue, "weapons", "dagger", -1)).toThrow(MutationError);
    expect(() => setItemQuantity(rogue, "weapons", "club", 1)).toThrow(MutationError);
  });

  it("keeps an item with no flag as it is, which is equipped", () => {
    const sword = select2014(EMPTY, ["weapons"], "longsword");
    expect(itemsOf(setItemQuantity(sword, "weapons", "longsword", 2))).toEqual({ "weapons/longsword": { quantity: 2 } });
    expect(built(setItemQuantity(sword, "weapons", "longsword", 2)).weaponAttacks.map((attack) => attack.key)).toContain("longsword");
    const plain = select2014(EMPTY, ["weapons"], "longsword", undefined, 1);
    expect(itemsOf(setItemQuantity(plain, "weapons", "longsword", 2))).toEqual({ "weapons/longsword": { quantity: 2 } });
  });

  it("keeps the items of the background when the class changes, and coins that the user changed", () => {
    let entity = addClass2014(select2014(EMPTY, ["background"], "acolyte"), "wizard");
    entity = replaceClass2014(setCoins(entity, { gp: 4 }), "wizard", "cleric");
    expect(Object.keys(itemsOf(entity)).sort()).toEqual([
      "armor/shield",
      "equipment/clothes-common",
      "equipment/incense",
      "equipment/pouch",
      "equipment/vestements",
      "treasure/gp",
    ]);
    expect(built(entity).coins.gp).toBe(4);
  });

  it("lists the items that go in previewChange", () => {
    const rogue = addClass2014(EMPTY, "rogue");
    const { removedPicks, nextEntity } = previewChange2014(rogue, { type: "replaceClass", fromClassKey: "rogue", toClassKey: "bard" });
    expect(removedPicks.map((pick) => pick.path.join("/"))).toEqual(expect.arrayContaining(["equipment/thieves-tools"]));
    expect(removedPicks.find((pick) => pick.optionKey === "thieves-tools")?.optionName).toMatch(/^Thieves.s? Tools$/i);
    expect(itemsOf(nextEntity)).toEqual(itemsOf(replaceClass2014(rogue, "rogue", "bard")));
  });

  it("removes the facts of an item that goes, empties its worn slot, and removes the marked custom items", () => {
    let rogue = addClass2014(EMPTY, "rogue");
    rogue = setValue2014(rogue, "itemFacts", { "armor/leather": { notes: "Old" }, "weapons/club": { notes: "Kept" }, "custom/a1": { notes: "Gone" } });
    rogue = setValue2014(rogue, "wornArmor", "leather");
    rogue = setValue2014(rogue, "customItems", [
      { id: "a1", name: "Guild badge", quantity: 1, starting: "class" },
      { id: "b2", name: "Lucky coin", quantity: 1 },
      { id: "c3", name: "Prayer beads", quantity: 1, starting: "background" },
    ]);
    const fighter = replaceClass2014(rogue, "rogue", "fighter");
    expect(fighter.values?.itemFacts).toEqual({ "weapons/club": { notes: "Kept" } });
    expect(fighter.values?.wornArmor).toBeNull();
    expect(fighter.values?.customItems?.map((item) => item.id)).toEqual(["b2", "c3"]);
    expect(built(fighter).wornArmor).toBeNull();
    expect(built(replaceClass2014(rogue, "rogue", "bard")).wornArmor).toBe("leather");
  });

  it("removes the fixed items of the class that removeClass takes away", () => {
    let entity = addClass2014(EMPTY, "rogue");
    entity = {
      ...entity,
      selections: entity.selections.map((s) => (s.key === "class" ? { key: "class", options: [...chosenOptions(s), { key: "fighter", selections: [] }] } : s)),
    };
    expect(itemsOf(removeClass2014(entity, "rogue"))).toEqual({});
  });

  it("takes the items and the coins of a background away, and keeps the coins that the user changed", () => {
    const acolyte = select2014(EMPTY, ["background"], "acolyte");
    expect(itemsOf(deselect2014(acolyte, ["background"], "acolyte"))).toEqual({});
    expect(itemsOf(deselect2014(setCoins(acolyte, { gp: 4 }), ["background"], "acolyte"))).toEqual({ "treasure/gp": { quantity: 4, equipped: true } });
  });

  it("gives the items of a new first class in a character with two classes", () => {
    let entity = addClass2014(setAbilityScores(EMPTY, { str: 13, dex: 13, con: 13, int: 13, wis: 13, cha: 13 }), "rogue");
    entity = {
      ...entity,
      selections: entity.selections.map((s) => (s.key === "class" ? { key: "class", options: [...chosenOptions(s), { key: "wizard", selections: [] }] } : s)),
    };
    const paladin = replaceClass2014(entity, "rogue", "paladin");
    expect(itemsOf(paladin)).toEqual(itemsOf(addClass2014(EMPTY, "paladin")));
    expect(optionsAt(paladin, ["class"]).map((o) => o.key)).toEqual(["paladin", "wizard"]);
  });

  it("wears the armor of the new class when the armor of the old one goes", () => {
    const rogue = setValue2014(addClass2014(EMPTY, "rogue"), "wornArmor", "leather");
    expect(built(replaceClass2014(rogue, "rogue", "paladin")).wornArmor).toBe("chain-mail");
  });

  it("removes the facts of an item that the new class gives also", () => {
    const rogue = setValue2014(addClass2014(EMPTY, "rogue"), "itemFacts", { "weapons/dagger": { notes: "Old" } });
    expect(replaceClass2014(rogue, "rogue", "bard").values?.itemFacts).toEqual({});
    expect(setClassLevel2014(rogue, "rogue", 2).values?.itemFacts).toEqual({ "weapons/dagger": { notes: "Old" } });
  });

  it("removes only the marked one of an item that the character holds twice", () => {
    const marked = addClass2014(EMPTY, "rogue");
    const twice: Entity2014 = {
      values: { itemFacts: { "weapons/dagger": { notes: "Kept" } } },
      selections: marked.selections.map((s) =>
        s.key === "weapons" ? { key: s.key, options: [...chosenOptions(s), { key: "dagger", value: { quantity: 3, equipped: false } }] } : s,
      ),
    };
    const fighter = replaceClass2014(twice, "rogue", "fighter");
    expect(itemsOf(fighter)).toEqual({ "weapons/dagger": { quantity: 3, equipped: false } });
    expect(fighter.values?.itemFacts).toEqual({ "weapons/dagger": { notes: "Kept" } });
    expect(setItemQuantity(twice, "weapons", "dagger", 5)).toBe(twice);
    expect(itemsOf(setItemQuantity(twice, "weapons", "dagger", 4))["weapons/dagger"]).toEqual({ quantity: 4, equipped: true });
  });

  it("counts coins that the character holds twice", () => {
    const entity: Entity2014 = {
      selections: [
        {
          key: "treasure",
          options: [
            { key: "gp", value: { quantity: 15 } },
            { key: "gp", value: { quantity: 5 } },
          ],
        },
      ],
    };
    expect(built(entity).coins.gp).toBe(20);
    expect(built(subtractCoins(entity, { gp: 5 })).coins.gp).toBe(15);
  });
});
