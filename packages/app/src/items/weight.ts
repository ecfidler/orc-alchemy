// The weight of the items (ORC-556, docs/design/inventory.md "The total weight", "The carrying capacity" and "The mark"):
// pure values, for the Weight box of the Inventory popup, for the weight line of the Equipment box, and for the weight
// popup (ORC-564, "The weight popup"). The numbers come from the build of the engine. This module gives their words.
import type { CharacterBuild } from "../engine/character-2014.ts";
import { type EncumbranceStatus2014, engine2014 } from "../engine/engine-2014.ts";
import { capitalized } from "../engine/sheet-text.ts";
import { poundsNumber, weightText } from "./item-lines.ts";

/** A number to two decimals or fewer. */
const twoDecimals = (value: number) => Math.round(value * 100) / 100;

/** The words of the mark of the weight. */
export type WeightMark = "Encumbered" | "Heavily encumbered" | "Over capacity";

const MARKS: Record<EncumbranceStatus2014, WeightMark | null> = {
  normal: null,
  encumbered: "Encumbered",
  "heavily-encumbered": "Heavily encumbered",
  "over-capacity": "Over capacity",
};

/** The mark of the weight (inventory.md "The mark"), from the step of the engine; null for no mark. */
export const weightMark = (status: EncumbranceStatus2014): WeightMark | null => MARKS[status];

/** The text of the weight: "96 / 135 lb." */
export const weightLineText = (total: number, capacity: number): string => `${poundsNumber(total)} / ${weightText(capacity)}`;

/** A step of the variant encumbrance: its mark, and the limit in lb. that the total is more than. */
export interface WeightStep {
  mark: WeightMark;
  limit: number;
}

/** The weight of an Inventory: what the weight line, the Weight box and the weight popup show. */
export interface InventoryWeight {
  /** The lb of the items, without the coins. */
  items: number;
  /** The lb of the coins. */
  coins: number;
  total: number;
  capacity: number;
  /** Why the capacity is so: "Strength 9 × 15 lb.", with " × 2 (Large)" for a size factor other than 1. */
  reason: string;
  mark: WeightMark | null;
  /** The steps with their limits, with Variant encumbrance on. */
  steps?: WeightStep[];
}

/** The weight of the items and the coins of a character, with its capacity and its mark. */
export function weightOf({ built }: Pick<CharacterBuild, "built">): InventoryWeight {
  const { CARRY_SIZE_FACTORS, computeCoinWeight, encumbranceLimits } = engine2014();
  const { totalWeight: total, carryingCapacity: capacity, encumbranceStatus, variantEncumbrance } = built;
  const strength = built.abilities.str;
  const size = built.carryingSizeOverride ?? built.size;
  const factor = CARRY_SIZE_FACTORS[size];
  const coins = computeCoinWeight(built.coins);
  const limits = encumbranceLimits(strength, size);
  return {
    items: twoDecimals(total - coins),
    coins: twoDecimals(coins),
    total: twoDecimals(total),
    capacity,
    reason: `Strength ${strength} × 15 lb.${factor === 1 ? "" : ` × ${factor} (${capitalized(size)})`}`,
    mark: weightMark(encumbranceStatus),
    ...(variantEncumbrance && {
      steps: [
        { mark: "Encumbered", limit: limits.encumbered },
        { mark: "Heavily encumbered", limit: limits.heavilyEncumbered },
        { mark: "Over capacity", limit: limits.capacity },
      ],
    }),
  };
}
