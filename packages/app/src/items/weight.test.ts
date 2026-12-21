// Tests of the total weight, the capacity and the mark (ORC-556, docs/design/inventory.md "The total weight", "The
// carrying capacity" and "The mark"), with the rules of the port.
import { beforeAll, expect, test } from "vitest";
import { loadWeightRules, type WeightRules } from "../engine/weight-rules.ts";
import { carryingCapacity, totalWeight, weightLineText, weightMark } from "./weight.ts";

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
