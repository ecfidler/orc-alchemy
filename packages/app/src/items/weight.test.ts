// Tests of the total weight, the capacity and the mark (ORC-556, ORC-564, docs/design/inventory.md "The total
// weight", "The carrying capacity", "The mark" and "The weight popup"), with the rules of the port.
import { beforeAll, expect, test } from "vitest";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import type { Size } from "./facts.ts";
import { carryingCapacity, totalWeight, weigh, weightLineText, weightMark } from "./weight.ts";

let rules: WeightRules;
beforeAll(async () => {
  rules = await loadWeightRules();
});

const mark = (total: number, strength: number, variant: boolean) =>
  weightMark(rules.encumbrance({ totalWeight: total, strength, effectiveSize: "medium", variantEncumbrance: variant }));

test("20 arrows, a Shield and 100 gp: 7 lb. of items, 2 lb. of coins, 9 lb. in all", () => {
  const rows = [
    { weight: 0.05, quantity: 20 },
    { weight: 6, quantity: 1 },
  ];
  expect(totalWeight(rows)).toBe(7);
  const coins = rules.coinWeight({ cp: 0, sp: 0, ep: 0, gp: 100, pp: 0 });
  expect(coins).toBe(2);
  expect(totalWeight(rows, coins)).toBe(9);
});

test("an item with no weight adds nothing, and the total has two decimals or fewer", () => {
  expect(totalWeight([{ quantity: 1 }, { weight: 1 / 3, quantity: 1 }])).toBe(0.33);
});

test("the capacity is Strength times 15 lb. times the factor of the size", () => {
  expect(carryingCapacity(10, "medium", rules)).toBe(150);
  expect(carryingCapacity(10, "tiny", rules)).toBe(75);
  expect(carryingCapacity(9, "large", rules)).toBe(270);
});

test("the mark: Over capacity only past the capacity, and the three steps of the variant encumbrance", () => {
  expect(mark(150, 10, false)).toBeNull();
  expect(mark(150.05, 10, false)).toBe("Over capacity");
  expect(mark(95, 9, true)).toBe("Heavily encumbered");
  expect(mark(46, 9, true)).toBe("Encumbered");
  expect(mark(45, 9, true)).toBeNull();
});

test("the text of the weight: 96 / 135 lb.", () => {
  expect(weightLineText(96, 135)).toBe("96 / 135 lb.");
  expect(weightLineText(108.5, 1350)).toBe("108.5 / 1,350 lb.");
});

const NO_COINS = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
/** The weight of `lb` of items for a character of the Strength and the size. */
const carried = (lb: number, strength: number, size: Size = "medium", variant = false) =>
  weigh([{ weight: lb, quantity: 1 }], NO_COINS, { strength, size, variant }, rules);

test("the weight popup: 20 arrows, a Shield and 100 gp are Items 7, Coins 2 and Total 9; a Dice set adds nothing", () => {
  const rows = [{ weight: 0.05, quantity: 20 }, { weight: 6, quantity: 1 }, { quantity: 1 }];
  const weight = weigh(rows, { ...NO_COINS, gp: 100 }, { strength: 9, size: "medium", variant: false }, rules);
  expect(weight).toEqual({ items: 7, coins: 2, total: 9, capacity: 135, reason: "Strength 9 × 15 lb.", mark: null });
});

test("Strength 9, Medium and 108.5 lb.: 135 lb. with its reason and no mark; the reason names a size factor other than 1", () => {
  expect(carried(108.5, 9)).toMatchObject({ total: 108.5, capacity: 135, reason: "Strength 9 × 15 lb.", mark: null });
  expect(carried(108.5, 9, "large")).toMatchObject({ capacity: 270, reason: "Strength 9 × 15 lb. × 2 (Large)" });
  expect(carried(1, 9, "tiny")).toMatchObject({ capacity: 67.5, reason: "Strength 9 × 15 lb. × 0.5 (Tiny)" });
  expect(carried(1, 9, "small").reason).toBe("Strength 9 × 15 lb.");
});

test("the steps of Variant encumbrance agree with the port at each limit, for each size", () => {
  expect(carried(95, 9, "medium", true)).toMatchObject({
    mark: "Heavily encumbered",
    steps: [
      { mark: "Encumbered", limit: 45 },
      { mark: "Heavily encumbered", limit: 90 },
      { mark: "Over capacity", limit: 135 },
    ],
  });
  for (const size of Object.keys(rules.carryFactors) as Size[]) {
    const { steps } = carried(0, 9, size, true);
    let before = null;
    for (const { mark: step, limit } of steps!) {
      // At the limit the step before it still applies: the limit is "more than".
      expect(carried(limit, 9, size, true).mark).toBe(before);
      expect(carried(limit + 0.01, 9, size, true).mark).toBe(step);
      before = step;
    }
  }
});
