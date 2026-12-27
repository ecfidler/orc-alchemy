// Tests of the total weight, the capacity and the mark (ORC-556, ORC-564, docs/design/inventory.md "The total
// weight", "The carrying capacity", "The mark" and "The weight popup"), from the build of the engine.
import { setCoins } from "@orc-alchemy/engine/2014";
import { expect, test } from "vitest";
import { inventoryTestHooks } from "../components/test-inventory.tsx";
import { evaluationOf } from "../engine/character-2014.ts";
import { type Coins, type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import { type Size, setItemSize, setVariantEncumbrance } from "./facts.ts";
import { type InventoryWeight, weightLineText, weightOf } from "./weight.ts";

inventoryTestHooks();

const NO_COINS: Coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
interface Load {
  strength: number;
  size?: Size;
  variant?: boolean;
  coins?: Partial<Coins>;
}

/** The weight of a character that has only this custom items: the lb of one and the quantity. */
function weigh(items: { weight?: number; quantity: number }[], { strength, size = "medium", variant = false, coins }: Load): InventoryWeight {
  const { addCustomItem, emptyCharacter, setAbilityScores } = engine2014();
  const scores = { str: strength, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  let entity: Entity2014 = setCoins(setAbilityScores(emptyCharacter(), scores, "manual-entry"), { ...NO_COINS, ...coins });
  entity = setVariantEncumbrance(setItemSize(entity, size), variant);
  for (const { weight, quantity } of items) entity = addCustomItem(entity, { name: "Load", type: "gear", quantity }, { weight }).entity;
  return weightOf(evaluationOf(entity));
}
/** The weight of `lb` of items for a character of the Strength and the size. */
const carried = (lb: number, strength: number, size?: Size, variant?: boolean) => weigh([{ weight: lb, quantity: 1 }], { strength, size, variant });

test("an item with no weight adds nothing, and the total has two decimals or fewer", () => {
  expect(weigh([{ quantity: 1 }, { weight: 1 / 3, quantity: 1 }], { strength: 10 }).total).toBe(0.33);
});

test("the capacity is Strength times 15 lb. times the factor of the size", () => {
  expect(carried(0, 10).capacity).toBe(150);
  expect(carried(0, 10, "tiny").capacity).toBe(75);
  expect(carried(0, 9, "large").capacity).toBe(270);
});

test("the mark: Over capacity only past the capacity, and the three steps of the variant encumbrance", () => {
  expect(carried(150, 10).mark).toBeNull();
  expect(carried(150.05, 10).mark).toBe("Over capacity");
  expect(carried(95, 9, "medium", true).mark).toBe("Heavily encumbered");
  expect(carried(46, 9, "medium", true).mark).toBe("Encumbered");
  expect(carried(45, 9, "medium", true).mark).toBeNull();
});

test("the text of the weight: 96 / 135 lb.", () => {
  expect(weightLineText(96, 135)).toBe("96 / 135 lb.");
  expect(weightLineText(108.5, 1350)).toBe("108.5 / 1,350 lb.");
});

test("the weight popup: 20 arrows, a Shield and 100 gp are Items 7, Coins 2 and Total 9; a Dice set adds nothing", () => {
  const rows = [{ weight: 0.05, quantity: 20 }, { weight: 6, quantity: 1 }, { quantity: 1 }];
  expect(weigh(rows, { strength: 9, coins: { gp: 100 } })).toEqual({
    items: 7,
    coins: 2,
    total: 9,
    capacity: 135,
    reason: "Strength 9 × 15 lb.",
    mark: null,
  });
});

test("Strength 9, Medium and 108.5 lb.: 135 lb. with its reason and no mark; the reason names a size factor other than 1", () => {
  expect(carried(108.5, 9)).toMatchObject({ total: 108.5, capacity: 135, reason: "Strength 9 × 15 lb.", mark: null });
  expect(carried(108.5, 9, "large")).toMatchObject({ capacity: 270, reason: "Strength 9 × 15 lb. × 2 (Large)" });
  expect(carried(1, 9, "tiny")).toMatchObject({ capacity: 67.5, reason: "Strength 9 × 15 lb. × 0.5 (Tiny)" });
  expect(carried(1, 9, "small").reason).toBe("Strength 9 × 15 lb.");
});

test("the steps of Variant encumbrance agree with the mark at each limit, for each size", () => {
  expect(carried(95, 9, "medium", true)).toMatchObject({
    mark: "Heavily encumbered",
    steps: [
      { mark: "Encumbered", limit: 45 },
      { mark: "Heavily encumbered", limit: 90 },
      { mark: "Over capacity", limit: 135 },
    ],
  });
  for (const size of Object.keys(engine2014().CARRY_SIZE_FACTORS) as Size[]) {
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
