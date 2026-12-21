// Shared constants and helpers for SRD 5.1 magic-item importer scripts.

import type { ItemUses } from "../src/format/srd51-schema.ts";

export const DRAGON_SCALE_COLORS = ["black", "blue", "brass", "bronze", "copper", "gold", "green", "red", "silver", "white"] as const;

export const SWORD_VARIANTS = ["greatsword", "longsword", "rapier", "scimitar", "shortsword"] as const;

export const ONE_DAWN: ItemUses = { unit: "use", amount: 1, recharge: "dawn", recover: "all" };

export const THREE_CHARGES_DAWN: ItemUses = { unit: "charge", amount: 3, recharge: "dawn", recover: "1d3" };

export function swordVariants(prefix: string, uses: ItemUses): Record<string, ItemUses> {
  return Object.fromEntries(SWORD_VARIANTS.map((v) => [`${prefix}-${v}`, uses]));
}
