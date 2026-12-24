// The weight rules of the port for the Inventory (ORC-556, docs/design/inventory.md "The total weight" and "The mark"):
// computeCoinWeight, computeEncumbranceStatus2014 and the size factors of the capacity, from the 2014 entry of the
// engine. The entry loads by a dynamic import, in its own chunk: a static import puts the 2014 rules in the main chunk
// (srd51-items.ts, ORC-552). The types are erased, so they add nothing to the chunk.
import type { Coins, EncumbranceStatus2014, Size2014 } from "@orc-alchemy/engine/2014";

export type { Coins, EncumbranceStatus2014 } from "@orc-alchemy/engine/2014";

/** The weight rules of the port. */
export interface WeightRules {
  /** The weight of the coins in lb.: 50 coins weigh 1 lb. */
  coinWeight: (coins: Coins) => number;
  /** The step of the encumbrance, which changes no value of the sheet. */
  encumbrance: (input: { totalWeight: number; strength: number; effectiveSize: Size2014; variantEncumbrance: boolean }) => EncumbranceStatus2014;
  /** The factor of each size for the capacity (SRD 5.1, "Lifting and Carrying"). */
  carryFactors: Readonly<Record<Size2014, number>>;
}

let rules: Promise<WeightRules> | undefined;

/** Loads the weight rules of the port, one time. */
export function loadWeightRules(): Promise<WeightRules> {
  rules ??= import("@orc-alchemy/engine/2014").then(
    ({ computeCoinWeight, computeEncumbranceStatus2014, CARRY_SIZE_FACTORS }) => ({
      coinWeight: computeCoinWeight,
      encumbrance: computeEncumbranceStatus2014,
      carryFactors: CARRY_SIZE_FACTORS,
    }),
    (error) => {
      rules = undefined;
      throw error;
    },
  );
  return rules;
}
