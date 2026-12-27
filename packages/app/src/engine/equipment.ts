// The stored items of a character (ORC-59): its item lists and its custom items, as the entity has them. The items with
// what the user changed of them are in the build (`inventory`), and their writes are in the engine.
import type { ItemList } from "../items/identity.ts";
import { type Entity2014, engine2014, type InventoryItem2014 } from "./engine-2014.ts";

export interface StoredItem {
  key: string;
  quantity: number;
  equipped: boolean;
  /** From the fixed starting equipment of a class or a background, such as the Shield of a Cleric (ORC-506). */
  starting: boolean;
}

/** The items that the entity stores in an item list, such as "armor", in the order of the entity. */
export const storedItems = (entity: Entity2014, list: ItemList): StoredItem[] => {
  const { optionsAt, readItemValue } = engine2014();
  return optionsAt(entity, [list]).map(({ key, value }) => {
    const { quantity, equipped = true, starting } = readItemValue(value);
    return { key, quantity, equipped, starting: starting !== undefined };
  });
};

/** The stored item of an item list with the key; undefined for an item that only a starting equipment pick gives. */
export const storedItem = (entity: Entity2014, list: ItemList, key: string): StoredItem | undefined =>
  storedItems(entity, list).find((item) => item.key === key);

/** True for the row of an equipment pack that only a starting pick gives: the lists show its contents, and not the pack (ORC-510). */
export const isPickedPack = (entity: Entity2014, { isPackContainer, key }: Pick<InventoryItem2014, "isPackContainer" | "key">): boolean =>
  isPackContainer === true && storedItem(entity, "equipment", key) === undefined;

/** The custom items, as stored. */
export const customItems = ({ values }: Entity2014) => values?.customItems ?? [];
