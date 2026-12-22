// The total weight, the carrying capacity and the mark of the weight (ORC-556, docs/design/inventory.md "The total
// weight", "The carrying capacity" and "The mark"): pure values, for the Weight box of the Inventory popup, for the weight line
// of the Equipment box, and for the weight popup (ORC-564, "The weight popup").
//
// The rules come from the port (engine/weight-rules.ts): the weight of the coins, the step of the encumbrance and the
// size factors. This module adds what the port does not have: the sum of the rows to two decimals, the capacity as a
// value, the words of the mark and the text of the weight.
import { capitalized } from "../engine/sheet-text.ts";
import type { Coins, EncumbranceStatus2014, WeightRules } from "../engine/weight-rules.ts";
import type { Size } from "./facts.ts";
import { poundsNumber, weightText } from "./item-lines.ts";

/** A number to two decimals or fewer. */
export const twoDecimals = (value: number) => Math.round(value * 100) / 100;

/** A row as the total needs it: the lb of one item, or none, and the quantity that the row shows. */
export interface WeighedRow {
  weight?: number;
  quantity: number;
}

/**
 * The total weight: the weight of one item times the quantity of each row, and the weight of the coins in lb. A row
 * with no weight adds nothing. Two decimals or fewer.
 */
export function totalWeight(rows: readonly WeighedRow[], coinPounds = 0): number {
  const items = rows.reduce((sum, row) => sum + (row.weight ?? 0) * Math.max(0, row.quantity), 0);
  return twoDecimals(items + coinPounds);
}

/** The carrying capacity: the Strength score times 15 lb., times the factor of the size of the port. */
export const carryingCapacity = (strength: number, size: Size, rules: Pick<WeightRules, "carryFactors">): number => strength * 15 * rules.carryFactors[size];

/** The words of the mark of the weight. */
export type WeightMark = "Encumbered" | "Heavily encumbered" | "Over capacity";

const MARKS: Record<EncumbranceStatus2014, WeightMark | null> = {
  normal: null,
  encumbered: "Encumbered",
  "heavily-encumbered": "Heavily encumbered",
  "over-capacity": "Over capacity",
};

/** The mark of the weight (inventory.md "The mark"), from the step of the port; null for no mark. */
export const weightMark = (status: EncumbranceStatus2014): WeightMark | null => MARKS[status];

/** The text of the weight: "96 / 135 lb." */
export const weightLineText = (total: number, capacity: number): string => `${poundsNumber(total)} / ${weightText(capacity)}`;

/** A step of the variant encumbrance: its mark, and the limit in lb. that the total is more than. */
export interface WeightStep {
  mark: WeightMark;
  limit: number;
}

/** The three steps of the variant encumbrance, each with the lb. for one point of Strength. The port keeps these numbers in its code. */
const STEPS: readonly { mark: WeightMark; perPoint: number }[] = [
  { mark: "Encumbered", perPoint: 5 },
  { mark: "Heavily encumbered", perPoint: 10 },
  { mark: "Over capacity", perPoint: 15 },
];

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

/** What the capacity and the mark of a character come from. */
export interface Carrier {
  strength: number;
  size: Size;
  /** The switch "Variant encumbrance" of the character. */
  variant: boolean;
}

/** The reason of the capacity (inventory.md "The weight popup"). */
function capacityReason({ strength, size }: Carrier, rules: Pick<WeightRules, "carryFactors">): string {
  const factor = rules.carryFactors[size];
  const base = `Strength ${strength} × 15 lb.`;
  return factor === 1 ? base : `${base} × ${factor} (${capitalized(size)})`;
}

/** The weight of the rows and the coins of a character, with its capacity and its mark. */
export function weigh(rows: readonly WeighedRow[], coins: Coins, carrier: Carrier, rules: WeightRules): InventoryWeight {
  const { strength, size, variant } = carrier;
  const coinPounds = rules.coinWeight(coins);
  const total = totalWeight(rows, coinPounds);
  return {
    items: totalWeight(rows),
    coins: twoDecimals(coinPounds),
    total,
    capacity: carryingCapacity(strength, size, rules),
    reason: capacityReason(carrier, rules),
    mark: weightMark(rules.encumbrance({ totalWeight: total, strength, effectiveSize: size, variantEncumbrance: variant })),
    ...(variant && { steps: STEPS.map(({ mark, perPoint }) => ({ mark, limit: strength * perPoint * rules.carryFactors[size] })) }),
  };
}
