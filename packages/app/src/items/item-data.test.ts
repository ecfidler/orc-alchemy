import { beforeAll, describe, expect, test, vi } from "vitest";
import { srdList } from "../engine/srd-lists.ts";
import { itemCost, itemData, itemWeight, loadItemData } from "./item-data.ts";
import { rowCount, usesTag } from "./item-uses.ts";

beforeAll(() => loadItemData());

test("a Shield weighs 6 lb.; the old engine has no weight for it", async () => {
  const shield = (await srdList("armor")).find((item) => item.key === "shield");
  expect((shield as Record<string, unknown>).weight).toBeUndefined();
  expect(itemWeight("armor", "shield", null)).toBe(6);
});

test("before the load, a reader gives the engine fact or nothing", async () => {
  vi.resetModules();
  const fresh = await import("./item-data.ts");
  expect(fresh.itemData("armor", "shield")).toBeUndefined();
  expect(fresh.itemWeight("armor", "shield", null)).toBeUndefined();
  await fresh.loadItemData();
  expect(fresh.itemWeight("armor", "shield", null)).toBe(6);
});

describe("the facts of the data", () => {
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
