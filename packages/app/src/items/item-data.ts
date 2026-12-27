// The weight, the cost and the category of an SRD item for the item view and the Compendium (ORC-552,
// docs/design/inventory.md "The item data"), from the content of the 2014 engine, packages/engine/content/srd51.json.
// ORC-543: the module goes when the Compendium reads the records of the 2014 engine. The items of a character are in the
// build of the engine (inventory.ts).
//
// The data loads one time, in its own chunk (loadItemData). Before the load, an item has no data, thus a caller must
// await loadItemData() before it shows the weight or the cost of an item. A fact of srd51.json wins over the same fact of
// the lists of @pubdoor/dmv.

import { type EquipmentCategory2014, engineCostGp, loadSrd51Pack, type Pack2014 } from "../engine/srd51-items.ts";
import { type ItemList, itemIdentity } from "./identity.ts";

/** The SRD 5.1 facts of one item, from its record in srd51.json. */
export interface ItemData {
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
}

/** The data of one record; only the fields that it has. Only a gear record gives its category. */
function recordData(record: ItemRecord, category?: EquipmentCategory2014): ItemData {
  return {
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

/** The SRD 5.1 data of an item by its list and key; undefined when srd51.json has no record, or before the load. */
export const itemData = (list: ItemList, key: string): ItemData | undefined => index?.get(itemIdentity(list, key));

/** The lb of one item: the fact of srd51.json, else the weight that the engine gives. */
export const itemWeight = (list: ItemList, key: string, engineWeight?: number | null): number | undefined =>
  itemData(list, key)?.weight ?? engineWeight ?? undefined;

/** The cost of one item in gp: the fact of srd51.json, else the cost of the engine item ({ num, type }). */
export const itemCost = (list: ItemList, key: string, engineCost?: unknown): number | undefined => itemData(list, key)?.cost ?? engineCostGp(engineCost);
