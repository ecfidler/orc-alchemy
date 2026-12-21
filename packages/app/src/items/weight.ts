// The total weight, the carrying capacity and the mark of the weight (ORC-556, docs/design/inventory.md "The total
// weight", "The carrying capacity" and "The mark"): pure values, for the Weight box of the Inventory popup, and for the
// weight line and the weight popup that ORC-564 adds.
//
// The rules come from the port (engine/weight-rules.ts): the weight of the coins, the step of the encumbrance and the
// size factors. This module adds what the port does not have: the sum of the rows to two decimals, the capacity as a
// value, the words of the mark and the text of the weight.
import type { EncumbranceStatus2014, WeightRules } from "../engine/weight-rules.ts";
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
