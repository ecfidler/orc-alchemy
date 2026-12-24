// The item data of the 2014 content (ORC-552, docs/design/inventory.md "The item data", "The source of the uses",
// "Consumable" and "The count"): the SRD 5.1 facts of an item that the engine does not give, from the content of the
// port, packages/engine/content/srd51.json. Only this module reads srd51.json for items.
//
// The data loads one time, in its own chunk, with the loader of the engine (loadItemData, through
// engine/srd51-items.ts, which only loads the pack and converts engine values). Before the load, an item has no data,
// and each reader gives the engine fact or nothing; itemDataLoaded tells the two cases apart. Thus a caller must await
// loadItemData() before it shows the uses, Consumable, the weight or the cost of an item.
//
// A fact of srd51.json wins over the same fact of the engine; the engine fact applies when srd51.json has no record for
// the list and key, for example the ten magic item names outside SRD 5.1.
// The six engine items outside SRD 5.1 with a count (Driftglobe, Sending Stones, Cloak of Invisibility, Rod of the Pact
// Keeper +1 to +3) have no record, so their engine entries stay until the cutover (ORC-543).
//
// The app reads no count of an item from the engine.

import { recharge as rechargeName } from "../engine/sheet-features.ts";
import {
  type EquipmentCategory2014,
  engineCostGp,
  type ItemUseCost,
  loadSrd51Pack,
  type Pack2014,
  type PackItemUses as PortUses,
} from "../engine/srd51-items.ts";
import type { ItemOption, ItemUses, Recharge, Recover } from "./facts.ts";
import { type ItemList, itemIdentity } from "./identity.ts";

/** The SRD 5.1 facts of one item, from its record in srd51.json. */
export interface ItemData {
  /** The uses, in the shape of the app. Order 4 of the source of the uses. */
  uses?: ItemUses;
  /** True when one use takes 1 from the quantity. */
  consumed?: boolean;
  /**
   * The engine entries that the item replaces (inventory.md "The entries of an item"), by the ids of the port,
   * `<item key>/<name>`. The name can be different from the name of the engine entry (sheet-items.ts).
   */
  replacesEngineFeatures?: string[];
  /** The lb of one item. */
  weight?: number;
  /** The category of a gear item. */
  category?: EquipmentCategory2014;
  /** The cost in gp. */
  cost?: number;
}

/** The record fields that this module reads. */
interface ItemRecord {
  key: string;
  weight?: number;
  cost?: number;
  uses?: PortUses;
  consumed?: boolean;
  replacesEngineFeatures?: string[];
}

/**
 * The cost of an option in the shape of the app. The port gives a number, "chosen", or a range {min, max}; the app has
 * a number or "choice". The limits of a range stay text (inventory.md "What stays text"), thus a range is "choice".
 */
const optionCost = (cost: ItemUseCost | undefined): ItemOption["cost"] => (cost === undefined ? undefined : typeof cost === "number" ? cost : "choice");

/** The uses of a record in the shape of the app. The note of an option is not a part of the app shape. */
function appUses(uses: PortUses): ItemUses {
  const options = uses.options?.map((option): ItemOption => {
    const cost = optionCost(option.cost);
    return {
      name: option.name,
      ...(cost !== undefined && { cost }),
      ...(option.uses && { uses: { ...option.uses } }),
    };
  });
  return { unit: uses.unit, amount: uses.amount, recharge: uses.recharge, recover: uses.recover, ...(options && { options }) };
}

/** The data of one record; only the fields that it has. Only a gear record gives its category. */
function recordData(record: ItemRecord, category?: EquipmentCategory2014): ItemData {
  return {
    ...(record.uses && { uses: appUses(record.uses) }),
    ...(record.consumed !== undefined && { consumed: record.consumed }),
    ...(record.replacesEngineFeatures && { replacesEngineFeatures: [...record.replacesEngineFeatures] }),
    ...(record.weight !== undefined && { weight: record.weight }),
    ...(category !== undefined && { category }),
    ...(record.cost !== undefined && { cost: record.cost }),
  };
}

/** The item data of the pack, by the identity of the item (identity.ts): `armor/shield`. */
function indexPack(pack: Pack2014): Map<string, ItemData> {
  const index = new Map<string, ItemData>();
  const add = (list: ItemList, records: readonly ItemRecord[]) => {
    for (const record of records) index.set(itemIdentity(list, record.key), recordData(record));
  };
  for (const record of pack.equipment) index.set(itemIdentity("equipment", record.key), recordData(record, record.category));
  add("weapons", pack.weapons);
  add("armor", pack.armor);
  for (const record of pack.magicItems) index.set(itemIdentity(record.list, record.key), recordData(record));
  return index;
}

let index: Map<string, ItemData> | null = null;
let pending: Promise<void> | null = null;

/**
 * Loads the item data one time: the 2014 module of the engine and srd51.json, each in its own chunk. After a failed
 * load, the next call tries again.
 */
export function loadItemData(): Promise<void> {
  if (index) return Promise.resolve();
  pending ??= loadSrd51Pack().then(
    (pack) => {
      index = indexPack(pack);
    },
    (error) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

/** True after loadItemData has resolved. Before, a reader gives the engine fact or nothing, as for an item with no record. */
export const itemDataLoaded = (): boolean => index !== null;

/** The SRD 5.1 data of an item by its list and key; undefined when srd51.json has no record, or before the load. */
export const itemData = (list: ItemList, key: string): ItemData | undefined => index?.get(itemIdentity(list, key));

/** The lb of one item: the fact of srd51.json, else the weight that the engine gives. */
export const itemWeight = (list: ItemList, key: string, engineWeight?: number | null): number | undefined =>
  itemData(list, key)?.weight ?? engineWeight ?? undefined;

/** The cost of one item in gp: the fact of srd51.json, else the cost of the engine item ({ num, type }). */
export const itemCost = (list: ItemList, key: string, engineCost?: unknown): number | undefined => itemData(list, key)?.cost ?? engineCostGp(engineCost);

// The source of the uses (inventory.md "The source of the uses").

/** A value from each source, in the order of the sources. */
export interface Sources<T> {
  /** 1: set by hand, in the facts of the item. */
  byHand?: T;
  /** 2: the fields of a custom item. */
  custom?: T;
  /** 3: the key orc-alchemy.items/uses (or orc-alchemy.items/consumed) in the item map of the homebrew record. */
  homebrew?: T;
  /** 4: the item data of srd51.json. */
  data?: T;
}

/** The value of the first source that has one. A value takes the place of the later sources as a whole. */
export const firstSource = <T>(sources: Sources<T>): T | undefined => sources.byHand ?? sources.custom ?? sources.homebrew ?? sources.data;

/** The uses of an SRD or homebrew item: the first source with uses, with the item data as the last source. */
export const itemUses = (list: ItemList, key: string, sources: Omit<Sources<ItemUses>, "data"> = {}): ItemUses | undefined =>
  firstSource({ ...sources, data: itemData(list, key)?.uses });

/** True when the item is consumable: the first source with a value, with the item data as the last source. */
export const itemConsumable = (list: ItemList, key: string, sources: Omit<Sources<boolean>, "data"> = {}): boolean =>
  firstSource({ ...sources, data: itemData(list, key)?.consumed }) ?? false;

// The count (inventory.md "The count").

/** The count of a row: the amount of one copy times the quantity. Two wands of 7 charges give 14. Also for the own uses of an option. */
export const rowCount = (amount: number | undefined, quantity: number): number | undefined =>
  amount === undefined ? undefined : amount * Math.max(0, Math.trunc(quantity));

/** The words of each standard recharge, as the units of a feature (sheet-features.ts). */
const RECHARGE_UNITS: Record<string, string> = { "short-rest": "short-rest", "long-rest": "long-rest", dawn: "day", turn: "turn" };

/**
 * The tag of a count: when the uses come back, with what comes back when it is not all, as the tag of a resource:
 * "Dawn (1d6 + 4)", "Long rest", "Short rest (1)". A recharge Other shows its text: "7 days". The recharge "none" and no
 * recharge give no tag. The tag shows in capitals ("DAWN (1D6 + 4)") by its style.
 */
export function usesTag(uses: { amount?: number; recharge?: Recharge; recover?: Recover }): string | null {
  const { recharge, recover } = uses;
  if (recharge === undefined || recharge === "none") return null;
  const unit = RECHARGE_UNITS[recharge];
  const name = unit === undefined ? recharge : rechargeName(unit, uses.amount ?? 1);
  if (name === null) return null;
  return recover === undefined || recover === "all" ? name : `${name} (${recover})`;
}
