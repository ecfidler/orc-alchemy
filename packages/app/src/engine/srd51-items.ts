// The engine side of the item data of the 2014 content (ORC-552, docs/design/inventory.md "The item data"). This module
// only loads the pack of the port (packages/engine/content/srd51.json) with the loader of the engine, and converts the
// values of the engine to the values of the app. It does not index the records and does not read the facts of an item:
// items/item-data.ts is the one module that reads srd51.json for items, and it calls this module.
//
// The coin rates are defined here and not imported from the 2014 entry of the engine (COIN_GP of rules2014/constants.ts).
// A static import of that entry puts the 2014 rules in the main chunk: the build grew it from 747 kB to 926 kB (ORC-552).
// The entry loads only in its own chunk, by the dynamic import in loadSrd51Pack. srd51-items.test.ts keeps the two
// tables the same.
import type { Pack2014 } from "@orc-alchemy/engine";

export type { EquipmentCategory2014, ItemUseCost, ItemUses as PackItemUses, Pack2014 } from "@orc-alchemy/engine";

/** The gp of each coin type: 10 cp = 1 sp, 10 sp = 1 gp, 2 ep = 1 gp, 1 pp = 10 gp. The one home of the rates in the app. */
export const COIN_GP: Readonly<Record<string, number>> = { cp: 0.01, sp: 0.1, ep: 0.5, gp: 1, pp: 10 };

/** Loads the pack of the port: the 2014 module of the engine and srd51.json, each in its own chunk. */
export const loadSrd51Pack = (): Promise<Pack2014> => import("@orc-alchemy/engine/2014").then(({ loadSrd51 }) => loadSrd51());

/** A gp value to 4 places, as the importer of srd51.json rounds it: 3 sp is 0.3, not 0.30000000000000004. */
const round4 = (value: number): number => Math.round(value * 10000) / 10000;

/** The gp of an engine cost, such as { num: 5, type: "sp" } or { num: 5, type: "~:sp" }; undefined for a value that is not a cost. */
export function engineCostGp(cost: unknown): number | undefined {
  if (typeof cost !== "object" || cost === null) return undefined;
  const { num, type } = cost as { num?: unknown; type?: unknown };
  const coin = typeof type === "string" ? type.replace(/^~:/, "") : undefined;
  const rate = coin !== undefined && Object.hasOwn(COIN_GP, coin) ? COIN_GP[coin] : undefined;
  return typeof num === "number" && rate !== undefined ? round4(num * rate) : undefined;
}
