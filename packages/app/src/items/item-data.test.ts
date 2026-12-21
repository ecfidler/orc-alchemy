import type { ContentItem } from "@pubdoor/dmv";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { srdList } from "../engine/srd-lists.ts";
import { loadSrd51Pack } from "../engine/srd51-items.ts";
import type { ItemUses } from "./facts.ts";
import type { ItemList } from "./identity.ts";
import { itemConsumable, itemCost, itemData, itemUses, itemWeight, loadItemData, rowCount, usesTag } from "./item-data.ts";

beforeAll(() => loadItemData());

/** The engine list of an engine magic item, by its magic item type. */
const magicList = (item: ContentItem): ItemList => {
  const type = (item as Record<string, unknown>)["orcpub.dnd.e5.magic-items/type"];
  return type === "weapon" ? "magic-weapons" : type === "armor" ? "magic-armor" : "other-magic-items";
};

/** The identities of the engine items, as the app reads the engine content. */
async function engineIdentities(): Promise<Set<string>> {
  const [weapons, armor, equipment, magic] = await Promise.all([srdList("weapons"), srdList("armor"), srdList("equipment"), srdList("magic-items")]);
  return new Set([
    ...weapons.map((item) => `weapons/${item.key}`),
    ...armor.map((item) => `armor/${item.key}`),
    ...equipment.map((item) => `equipment/${item.key}`),
    ...magic.map((item) => `${magicList(item)}/${item.key}`),
  ]);
}

describe("the scenarios of the item data", () => {
  test("a Staff of Fire has 10 charges, the tag Dawn (1d6 + 4) and three options", () => {
    const uses = itemUses("magic-weapons", "staff-of-fire");
    expect(uses?.amount).toBe(10);
    expect(uses?.unit).toBe("charge");
    expect(usesTag(uses!)?.toUpperCase()).toBe("DAWN (1D6 + 4)");
    expect(uses?.options).toEqual([
      { name: "Burning Hands", cost: 1 },
      { name: "Fireball", cost: 3 },
      { name: "Wall of Fire", cost: 4 },
    ]);
  });

  test("a Shield weighs 6 lb.; the engine has no weight for it", async () => {
    const shield = (await srdList("armor")).find((item) => item.key === "shield");
    expect((shield as Record<string, unknown>).weight).toBeUndefined();
    expect(itemWeight("armor", "shield", null)).toBe(6);
  });

  test("the six engine items outside SRD 5.1 with a count keep their engine entries", async () => {
    const keys = ["driftglobe", "sending-stones", "cloak-of-invisibility", "rod-of-the-pact-keeper-1", "rod-of-the-pact-keeper-2", "rod-of-the-pact-keeper-3"];
    const magic = await srdList("magic-items");
    for (const key of keys) {
      const engineItem = magic.find((item) => item.key === key);
      expect(engineItem, key).toBeDefined();
      const list = magicList(engineItem!);
      // No record: no uses, no consumable and no engine entry that the item replaces.
      expect(itemData(list, key), key).toBeUndefined();
      expect(itemUses(list, key), key).toBeUndefined();
      expect(itemConsumable(list, key), key).toBe(false);
    }
    // The engine item keeps its entries (the Daylight trait of the Driftglobe).
    expect((magic.find((item) => item.key === "driftglobe") as Record<string, unknown[]>)["orcpub.dnd.e5.magic-items/modifiers"].length).toBeGreaterThan(0);
  });
});

test("each record of srd51.json with uses or consumed names an engine item with the same list and key", async () => {
  const engine = await engineIdentities();
  const pack = await loadSrd51Pack();
  const records: [string, { key: string; uses?: unknown; consumed?: unknown }][] = [
    ...pack.equipment.map((r) => ["equipment", r] as [string, typeof r]),
    ...pack.weapons.map((r) => ["weapons", r] as [string, typeof r]),
    ...pack.armor.map((r) => ["armor", r] as [string, typeof r]),
    ...pack.magicItems.map((r) => [r.list, r] as [string, typeof r]),
  ];
  const withUses = records.filter(([, record]) => record.uses !== undefined || record.consumed !== undefined);
  expect(withUses.length).toBeGreaterThan(100);
  expect(withUses.map(([list, record]) => `${list}/${record.key}`).filter((identity) => !engine.has(identity))).toEqual([]);
});

test("before the load, itemDataLoaded is false and a reader gives the engine fact or nothing", async () => {
  vi.resetModules();
  const fresh = await import("./item-data.ts");
  expect(fresh.itemDataLoaded()).toBe(false);
  expect(fresh.itemData("armor", "shield")).toBeUndefined();
  expect(fresh.itemWeight("armor", "shield", null)).toBeUndefined();
  await fresh.loadItemData();
  expect(fresh.itemDataLoaded()).toBe(true);
  expect(fresh.itemWeight("armor", "shield", null)).toBe(6);
});

describe("the source of the uses", () => {
  const hand: ItemUses = { unit: "charge", amount: 3, recharge: "long-rest" };
  const custom: ItemUses = { amount: 2 };
  const homebrew: ItemUses = { unit: "bead", amount: 5, recharge: "dawn" };

  test("the uses by hand win over each other source, as a whole", () => {
    expect(itemUses("magic-weapons", "staff-of-fire", { byHand: hand, custom, homebrew })).toEqual(hand);
  });

  test("the fields of a custom item win over the homebrew record and the item data", () => {
    expect(itemUses("magic-weapons", "staff-of-fire", { custom, homebrew })).toEqual(custom);
  });

  test("the homebrew record wins over the item data", () => {
    expect(itemUses("magic-weapons", "staff-of-fire", { homebrew })).toEqual(homebrew);
  });

  test("the item data is the last source", () => {
    expect(itemUses("magic-weapons", "staff-of-fire")?.amount).toBe(10);
    expect(itemUses("other-magic-items", "no-such-item")).toBeUndefined();
  });

  test("a Consumable by hand wins over the data", () => {
    expect(itemConsumable("equipment", "potion-of-healing")).toBe(true);
    expect(itemConsumable("equipment", "potion-of-healing", { byHand: false })).toBe(false);
    expect(itemConsumable("equipment", "rope-hempen-50-feet", { homebrew: true })).toBe(true);
  });
});

describe("the facts of the data", () => {
  test("a Potion of healing is consumable in both lists", () => {
    expect(itemData("equipment", "potion-of-healing")?.consumed).toBe(true);
    expect(itemData("other-magic-items", "potion-of-healing")?.consumed).toBe(true);
  });

  test("a Healer's kit has 10 uses with no recharge, and is not consumable", () => {
    const kit = itemData("equipment", "healer-s-kit");
    expect(kit?.uses).toMatchObject({ amount: 10, recharge: "none" });
    expect(kit?.consumed).toBeUndefined();
    expect(itemConsumable("equipment", "healer-s-kit")).toBe(false);
    expect(usesTag(kit!.uses!)).toBeNull();
    expect(kit?.category).toBe("adventuring-gear");
    expect(itemCost("equipment", "healer-s-kit")).toBe(5);
  });

  test("a cost that the player chooses, or a range, is a choice", () => {
    expect(itemUses("other-magic-items", "wand-of-magic-missiles")?.options?.[0]).toEqual({ name: "Magic Missile", cost: "choice" });
    expect(itemUses("other-magic-items", "ring-of-the-ram")?.options?.find((o) => o.name === "Attack")?.cost).toBe("choice");
  });

  test("a weight or a cost of srd51.json wins over the engine fact; the engine fact applies with no record", () => {
    expect(itemWeight("armor", "shield", 99)).toBe(6);
    expect(itemWeight("other-magic-items", "driftglobe", 1)).toBe(1);
    expect(itemWeight("other-magic-items", "driftglobe")).toBeUndefined();
    expect(itemCost("equipment", "healer-s-kit", { num: 99, type: "gp" })).toBe(5);
    expect(itemCost("other-magic-items", "driftglobe", { num: 5, type: "sp" })).toBe(0.5);
    expect(itemCost("other-magic-items", "driftglobe", { num: 5, type: "~:pp" })).toBe(50);
  });

  test("an engine cost in gp is rounded to 4 places, as the importer rounds it", () => {
    expect(itemCost("other-magic-items", "driftglobe", { num: 3, type: "sp" })).toBe(0.3);
    expect(itemCost("other-magic-items", "driftglobe", { num: 7, type: "cp" })).toBe(0.07);
  });

  test("only gear has a category", () => {
    expect(itemData("weapons", "longsword")?.category).toBeUndefined();
  });
});

describe("the count and its tag", () => {
  test("the count of a row is the amount times the quantity", () => {
    expect(rowCount(7, 2)).toBe(14);
    expect(rowCount(1, 2)).toBe(2);
    expect(rowCount(7, 0)).toBe(0);
    expect(rowCount(undefined, 2)).toBeUndefined();
  });

  test("the tag names the recharge and what comes back when it is not all", () => {
    expect(usesTag({ recharge: "long-rest", recover: "all" })).toBe("Long rest");
    expect(usesTag({ recharge: "short-rest", recover: 1 })).toBe("Short rest (1)");
    expect(usesTag({ recharge: "turn", amount: 1 })).toBe("Once per turn");
    expect(usesTag({ recharge: "7 days", recover: "all" })).toBe("7 days");
    expect(usesTag({ recharge: "none" })).toBeNull();
    expect(usesTag({})).toBeNull();
  });
});
