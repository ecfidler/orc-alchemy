// The item type, the identity and the order of the items of a character (ORC-551, docs/design/inventory.md "The item
// types", "The identity of an item" and "The order of the items").
//
// An SRD item, a homebrew magic item and an item from a starting equipment pick have the identity `<list>/<key>`: a
// key can be in two lists (potion-of-healing is gear and a magic item), thus the list is a part of the identity. A
// custom item has the identity `custom/<id>`, with the id that the app gives it (facts.ts).

/** The item type: the group of an item in the lists. */
export type ItemType = "weapon" | "armor" | "magic-item" | "gear" | "treasure";

/** The engine lists of the items, as the strict entity names its selections. */
export type ItemList = "weapons" | "armor" | "magic-weapons" | "magic-armor" | "other-magic-items" | "equipment" | "treasure";

/** The two engine vectors of the custom items: custom-equipment holds the Gear, custom-treasure the Treasure. */
export type CustomList = "custom-equipment" | "custom-treasure";

/** The two custom vectors, in the order of their types. */
export const CUSTOM_LISTS: readonly CustomList[] = ["custom-equipment", "custom-treasure"];

/** The item type of each engine list. A homebrew magic item is in one of the three magic lists. */
const LIST_TYPES: Record<ItemList, ItemType> = {
  weapons: "weapon",
  armor: "armor",
  "magic-weapons": "magic-item",
  "magic-armor": "magic-item",
  "other-magic-items": "magic-item",
  equipment: "gear",
  treasure: "treasure",
};

/** The engine lists of the items, in the order of their types. */
export const ITEM_LISTS = Object.keys(LIST_TYPES) as ItemList[];

/** True when the text is the name of an engine list of the items. */
export const isItemList = (list: string): list is ItemList => Object.hasOwn(LIST_TYPES, list);

/** The magic item lists. */
export const MAGIC_LISTS: readonly ItemList[] = ["magic-weapons", "magic-armor", "other-magic-items"];

/** The item type of the items of an engine list. */
export const listType = (list: ItemList): ItemType => LIST_TYPES[list];

/** The item type of a custom item, by the vector that holds it. */
export const customType = (list: CustomList): ItemType => (list === "custom-treasure" ? "treasure" : "gear");

/** The identity of an SRD item, a homebrew magic item, or an item from a starting equipment pick: `weapons/longsword`. */
export const itemIdentity = (list: ItemList, key: string) => `${list}/${key}`;

/** The identity of a custom item: `custom/k3f9x2ab`. */
export const customIdentity = (id: string) => `custom/${id}`;

/** The parts of an identity: the list and the key, or the id of a custom item. Null for a text that is not an identity. */
export function parseIdentity(identity: string): { list: ItemList; key: string } | { id: string } | null {
  const slash = identity.indexOf("/");
  if (slash <= 0 || slash === identity.length - 1) return null;
  const [head, rest] = [identity.slice(0, slash), identity.slice(slash + 1)];
  if (head === "custom") return { id: rest };
  return head in LIST_TYPES ? { list: head as ItemList, key: rest } : null;
}

const ID_LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 8;

/**
 * A new id for a custom item: 8 letters and digits, which is not in `taken`. The letters have no `^` and no `~`, so
 * the id never starts with them. `random` gives a number from 0 to 1, as Math.random.
 */
export function newCustomId(taken: ReadonlySet<string> = new Set(), random: () => number = Math.random): string {
  for (;;) {
    const id = Array.from({ length: ID_LENGTH }, () => ID_LETTERS[Math.floor(random() * ID_LETTERS.length) % ID_LETTERS.length]).join("");
    if (!taken.has(id)) return id;
  }
}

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
