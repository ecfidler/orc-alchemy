// The item type, the identity and the order of the items of a character (ORC-551, docs/design/inventory.md "The item
// types", "The identity of an item" and "The order of the items").
//
// An SRD item, a homebrew magic item and an item from a starting equipment pick have the identity `<list>/<key>`: a
// key can be in two lists (potion-of-healing is gear and a magic item), thus the list is a part of the identity. A
// custom item has the identity `custom/<id>`. The engine reads an identity (`parseItemIdentity`).
import type { ItemList2014 } from "../engine/engine-2014.ts";

/** The item type: the group of an item in the lists. */
export type ItemType = "weapon" | "armor" | "magic-item" | "gear" | "treasure";

/** The lists of the items, as the selections of a character name them. */
export type ItemList = ItemList2014;

/** The item type of each list. A homebrew magic item is in one of the three magic lists. */
const LIST_TYPES: Record<ItemList, ItemType> = {
  weapons: "weapon",
  armor: "armor",
  "magic-weapons": "magic-item",
  "magic-armor": "magic-item",
  "other-magic-items": "magic-item",
  equipment: "gear",
  treasure: "treasure",
};

/** The lists of the items, in the order of their types. */
export const ITEM_LISTS = Object.keys(LIST_TYPES) as ItemList[];

/** The magic item lists. */
export const MAGIC_LISTS: readonly ItemList[] = ["magic-weapons", "magic-armor", "other-magic-items"];

/** True for a list of the items, and not for the list "custom" of the custom items. */
export const isItemList = (list: string): list is ItemList => Object.hasOwn(LIST_TYPES, list);

/** The item type of the items of a list. */
export const listType = (list: ItemList): ItemType => LIST_TYPES[list];

/** The identity of an SRD item, a homebrew magic item, or an item from a starting equipment pick: `weapons/longsword`. */
export const itemIdentity = (list: ItemList, key: string) => `${list}/${key}`;

/** An item as the order needs it. Only a weapon, an armor or shield, and a magic item can be equipped. */
export interface OrderedItem {
  type: ItemType;
  name: string;
  equipped: boolean;
}

const TYPE_ORDER: readonly ItemType[] = ["weapon", "armor", "magic-item", "gear", "treasure"];
const EQUIPPABLE: ReadonlySet<ItemType> = new Set(["weapon", "armor", "magic-item"]);

/** The group of an item in the order: first the equipped items by type, then the other items by type. */
const groupOf = (item: OrderedItem) => (item.equipped && EQUIPPABLE.has(item.type) ? 0 : TYPE_ORDER.length) + TYPE_ORDER.indexOf(item.type);

/**
 * The items in the order of the box and the popup (inventory.md "The order of the items"): first the equipped items,
 * weapons, then armor and shield, then magic items; then the other items in the same order of types, then Gear, then
 * Treasure. In each group, by name, as byName of sheet-text.ts. A new array; the input does not change.
 */
export function sortItems<T extends OrderedItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => groupOf(a) - groupOf(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}
