// The item types of the Compendium (ORC-566, docs/design/compendium.md "The item types"): the words of each type, and
// its SRD items with the text of the list columns. The items come from the engine lists, less the names outside SRD 5.1.
// No pack holds an item of these types.

import { type SrdListName, srdList } from "../engine/srd-lists.ts";
import { outsideSrd } from "../items/compendium-items.ts";
import type { ItemList } from "../items/identity.ts";
import { itemData, loadItemData } from "../items/item-data.ts";
import {
  armorClassText,
  armorSubtype,
  damageText,
  gearCategoryName,
  propertiesText,
  type Rec,
  stealthText,
  strengthText,
  weaponSubtype,
} from "../items/item-lines.ts";
import { weightAndCost } from "../items/weight-cost.ts";

/** The item types, by the word of each in an address, in the order of the Scope table of the spec. */
export const ITEM_TYPE_WORDS = ["weapons", "armor", "gear"] as const;

export type ItemTypeWord = (typeof ITEM_TYPE_WORDS)[number];

export const isItemType = (word: string): word is ItemTypeWord => (ITEM_TYPE_WORDS as readonly string[]).includes(word);

/** The heading of each item type, its words in a sentence, and its engine list. The engine names of the two lists are the same word. */
export const ITEM_TYPES: Record<ItemTypeWord, { name: string; one: string; many: string; list: ItemList & SrdListName }> = {
  weapons: { name: "Weapons", one: "weapon", many: "weapons", list: "weapons" },
  armor: { name: "Armor", one: "armor item", many: "armor items", list: "armor" },
  gear: { name: "Gear", one: "gear item", many: "gear items", list: "equipment" },
};

/** The text of the list columns of the item types. A fact that the item does not have is absent. */
export interface ItemColumns {
  /** The column Type: the subtype, such as "Martial melee" or "Medium". */
  subtype?: string;
  /** A weapon. */
  damage?: string;
  properties?: string;
  /** An armor. */
  armorClass?: string;
  strength?: string;
  stealth?: string;
  /** Gear, such as "Musical instrument". */
  category?: string;
  weight?: string;
  cost?: string;
}

/** An SRD item of an item type. */
export interface SrdTypeItem extends ItemColumns {
  key: string;
  name: string;
  /** The record of the item in the engine list. */
  engineRecord: Rec;
  /** The place in the first order of the list. Items with the same place are in the order by name. Gear has none. */
  order?: number;
  /** Gear: the word of its category in the address of the list, such as "tool". */
  categoryWord?: string;
}

/** The subtypes of the weapons, in the order of the SRD table. */
const WEAPON_ORDER = ["Simple melee", "Simple ranged", "Martial melee", "Martial ranged"];
/** The subtypes of the armor, in the order of the SRD table. */
const ARMOR_ORDER = ["Light", "Medium", "Heavy", "Shield"];

/** The fields of an item besides its key, its name and its record. `place` is the place of the item in the engine list. */
const FIELDS: Record<ItemTypeWord, (key: string, record: Rec, place: number) => Partial<SrdTypeItem>> = {
  weapons(_key, record) {
    const subtype = weaponSubtype(record);
    return { subtype, damage: damageText(record), properties: propertiesText(record), order: WEAPON_ORDER.indexOf(subtype ?? "") };
  },
  armor(_key, record, place) {
    const subtype = armorSubtype(record);
    return {
      subtype,
      armorClass: armorClassText(record),
      strength: strengthText(record),
      stealth: stealthText(record),
      // In one subtype, the engine list has the order of the SRD table: Hide before Breastplate.
      order: ARMOR_ORDER.indexOf(subtype ?? "") * 100 + place,
    };
  },
  gear(key) {
    const category = itemData("equipment", key)?.category;
    // The two tool categories have one name, "Tool", so they are one category of the filter.
    return { category: gearCategoryName(category), categoryWord: category === "misc-tool" ? "tool" : category };
  },
};

const given = <T extends object>(fields: T): T => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;

/** Loads the SRD items of each item type, in the order of the engine lists, with the weight and the cost of the item data. */
export async function loadTypeItems(): Promise<Record<ItemTypeWord, SrdTypeItem[]>> {
  const [lists] = await Promise.all([Promise.all(ITEM_TYPE_WORDS.map((word) => srdList(ITEM_TYPES[word].list))), loadItemData()]);
  const items = ITEM_TYPE_WORDS.map((word, i) => [
    word,
    lists[i]!.flatMap((record, place): SrdTypeItem[] => {
      const { key, name } = record;
      if (outsideSrd(word, key)) return [];
      const engineRecord = record as Rec;
      return [{ key, name, engineRecord, ...given({ ...FIELDS[word](key, engineRecord, place), ...weightAndCost(ITEM_TYPES[word].list, key, engineRecord) }) }];
    }),
  ]);
  return Object.fromEntries(items);
}

/** The categories of the gear items, as [word, name], in the order of the names. */
export function gearCategories(items: readonly Pick<SrdTypeItem, "category" | "categoryWord">[]): [word: string, name: string][] {
  const names = new Map(items.flatMap((item) => (item.categoryWord && item.category ? [[item.categoryWord, item.category] as const] : [])));
  return [...names].sort((a, b) => a[1].localeCompare(b[1]));
}
