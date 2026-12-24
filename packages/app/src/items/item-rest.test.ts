// Tests of the uses of the items at the rests (ORC-563, docs/design/inventory.md "Rests and Dawn"): the recharges, what
// comes back, the options, the quantity, and the highest result of a roll.
import { expect, test } from "vitest";
import type { RestKind, RestUse } from "../engine/rest.ts";
import type { ItemUses } from "./facts.ts";
import type { InventoryItem } from "./inventory.ts";
import { highestRoll, itemRestUses } from "./item-rest.ts";
import { countOf, itemCountId, optionCountId, optionViews } from "./item-uses.ts";

/** An item row with these uses, as the Inventory builds it: `spent` holds the spent count of the item, then of each option by its name. */
function item(name: string, uses: ItemUses, spent: number, options: Record<string, number> = {}, quantity = 1): InventoryItem {
  const identity = `other-magic-items/${name}`;
  const counts = new Map([[itemCountId(identity), spent], ...Object.entries(options).map(([o, n]) => [optionCountId(identity, o), n] as const)]);
  const count = countOf(uses, quantity, counts, itemCountId(identity));
  return { identity, name, uses, ...(count && { count }), options: optionViews(uses, identity, quantity, counts) } as InventoryItem;
}
const rest = (items: InventoryItem[], kind: RestKind, all = false) => itemRestUses({ items }, kind, all);
const names = (uses: RestUse[]) => uses.map((use) => use.name);
/** What comes back at dawn of an item of 10 uses with this recover. */
const dawn = (recover: ItemUses["recover"], spent: number, quantity = 1) =>
  rest([item("Staff", { amount: 10, recharge: "dawn", recover }, spent, {}, quantity)], "dawn")[0];

test("a short rest gives back the recharge short-rest, a long rest also long-rest, and Dawn only dawn", () => {
  const items = ["short-rest", "long-rest", "dawn", "turn", "none", "7 days", "Dusk", undefined].map((recharge) =>
    item(recharge ?? "no recharge", { amount: 3, recharge }, 2),
  );
  expect(names(rest(items, "short"))).toEqual(["short-rest"]);
  expect(names(rest(items, "long"))).toEqual(["short-rest", "long-rest"]);
  expect(names(rest(items, "dawn"))).toEqual(["dawn"]);
});

test("all, or no text, gives back the spent count; a number and a roll give back no more than the spent count", () => {
  expect(dawn("all", 7)).toEqual({ id: "item/other-magic-items/Staff", name: "Staff", spent: 7, back: 7 });
  // Only a roll has a stop above what comes back: a number stops at its number, as a resource does.
  const back = (recover: ItemUses["recover"], spent: number) => [dawn(recover, spent)?.back, dawn(recover, spent)?.stop];
  expect(back(undefined, 7)).toEqual([7, undefined]);
  expect(back(3, 7)).toEqual([3, undefined]);
  expect(back(3, 2)).toEqual([2, undefined]);
  expect(back(0, 7)).toEqual([0, undefined]);
  expect(dawn("1d6 + 1", 9)).toMatchObject({ back: 7, stop: 9, roll: "1d6 + 1" });
  expect(dawn("1d6 + 4", 7)).toMatchObject({ back: 7, stop: 7, roll: "1d6 + 4" });
  // A text that the app cannot read starts at the spent count.
  expect(dawn("half", 7)).toMatchObject({ back: 7, stop: 7, roll: "half" });
});

test("the quantity raises the count, and not what comes back", () => {
  expect(dawn("1d6 + 1", 18, 2)).toMatchObject({ spent: 18, back: 7, stop: 18 });
  expect(dawn(3, 18, 2)).toEqual({ id: "item/other-magic-items/Staff", name: "Staff", spent: 18, back: 3 });
});

test("the rows have the order of the items; an option with its own uses has its own row after its item, by its own recharge", () => {
  const items = [
    item(
      "Staff of the Magi",
      {
        amount: 50,
        recharge: "dawn",
        recover: "4d6 + 2",
        options: [
          { name: "Web", cost: 2 },
          { name: "Spell Absorption", uses: { amount: 1, recharge: "dawn" } },
          { name: "Retributive Strike", uses: { amount: 1 } },
          { name: "Rest", uses: { amount: 2, recharge: "long-rest" } },
        ],
      },
      40,
      { "Spell Absorption": 1, "Retributive Strike": 1, Rest: 1 },
    ),
    item("Luck Blade", { options: [{ name: "Luck", uses: { amount: 1, recharge: "dawn" } }] }, 0),
    item("Amulet", { amount: 1, recharge: "dawn" }, 1),
  ];
  expect(rest(items, "dawn").map(({ name, spent, back }) => [name, spent, back])).toEqual([
    ["Staff of the Magi", 40, 26],
    ["Staff of the Magi: Spell Absorption", 1, 1],
    ["Amulet", 1, 1],
  ]);
  // With all, also the counts with no spent use.
  expect(names(rest(items, "dawn", true))).toEqual(["Staff of the Magi", "Staff of the Magi: Spell Absorption", "Luck Blade: Luck", "Amulet"]);
  expect(names(rest(items, "long"))).toEqual(["Staff of the Magi: Rest"]);
  expect(itemRestUses({}, "dawn", true)).toEqual([]);
});

test.each<[string, number | null]>([
  ["1d6 + 4", 10],
  ["4d6 + 2", 26],
  ["1d4", 4],
  ["d6", 6],
  ["2d4 − 1", 7],
  ["2d4 - 1", 7],
  ["1D6+4", 10],
  ["1d6 + 1d4 + 2", 12],
  ["2d6 − 1d4", 11],
  [" 1d20 ", 20],
  ["5", 5],
  ["1d4 − 10", 0],
  ["", null],
  ["half", null],
  ["1d6 +", null],
  ["-1", null],
  ["1d6 4", null],
  ["1d6 x 10", null],
])("the highest result of %j is %j", (text, highest) => {
  expect(highestRoll(text)).toBe(highest);
});
