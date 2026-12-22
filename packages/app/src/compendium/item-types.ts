// The item types of the Compendium (ORC-566, docs/design/compendium.md "The item types"): the words of each type, and
// its SRD items with the text of the list columns. The items come from the engine lists, less the names outside SRD 5.1.
// No pack holds an item of these types. The homebrew magic items are in a store of their own (ORC-567).

import { magicItemKey, magicItemName, nameToKw } from "../engine/content.ts";
import { type SrdListName, srdList } from "../engine/srd-lists.ts";
import { loadBaseRecords } from "../items/base-records.ts";
import { ITEM_WORDS, type ItemWord, outsideSrd } from "../items/compendium-items.ts";
import type { ItemList } from "../items/identity.ts";
import { itemData, loadItemData } from "../items/item-data.ts";
import {
  armorClassText,
  armorSubtype,
  damageText,
  gearCategoryName,
  homebrewOptionKeys,
  magicItemBaseName,
  magicItemRarity,
  magicItemType,
  magicTypeName,
  needsAttunement,
  propertiesText,
  RARITIES,
  type Rec,
  rarityName,
  stealthText,
  strengthText,
  weaponSubtype,
} from "../items/item-lines.ts";
import { weightAndCost } from "../items/weight-cost.ts";

export const isItemType = (word: string): word is ItemWord => (ITEM_WORDS as readonly string[]).includes(word);

/** The item types whose items are each one item of one engine list. */
type PlainTypeWord = Exclude<ItemWord, "magic-items">;

/** The heading of each item type and its words in a sentence. */
export const ITEM_TYPES: Record<ItemWord, { name: string; one: string; many: string }> = {
  weapons: { name: "Weapons", one: "weapon", many: "weapons" },
  armor: { name: "Armor", one: "armor item", many: "armor items" },
  gear: { name: "Gear", one: "gear item", many: "gear items" },
  "magic-items": { name: "Magic items", one: "magic item", many: "magic items" },
};

/** The engine list of each type but the magic items, which have three (magicItemList). The content list has the same word. */
export const PLAIN_LISTS: Record<PlainTypeWord, ItemList & SrdListName> = { weapons: "weapons", armor: "armor", gear: "equipment" };

/** The text of the list columns of the item types. A fact that the item does not have is absent. */
export interface ItemColumns {
  /** The column Type: the subtype, such as "Martial melee" or "Medium", or the type of a magic item, such as "Wand". */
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
  /** A magic item, such as "Very rare". */
  rarity?: string;
  /** A magic item: "Yes" or "No". */
  attunement?: string;
}

/** The fields of an item of an item type that no column shows. */
export interface ItemFields {
  /** The record of the item in the engine list. For an SRD magic item, the record of the first engine option of its name. */
  engineRecord?: Rec;
  /** The place in the first order of the list. Items with the same place are in the order by name. Only the weapons and the armor have one. */
  order?: number;
  /**
   * The words of the item in the address of the list: the category of a gear item, and the type, the rarity and the
   * attunement of a magic item.
   */
  categoryWord?: string;
  typeWord?: string;
  rarityWord?: string;
  attunementWord?: "yes" | "no";
  /** A magic item: the keys of its engine options. */
  optionKeys?: readonly string[];
}

/** An SRD item of an item type. */
export interface SrdTypeItem extends ItemColumns, ItemFields {
  key: string;
  name: string;
}

/** The subtypes of the weapons, in the order of the SRD table. */
const WEAPON_ORDER = ["Simple melee", "Simple ranged", "Martial melee", "Martial ranged"];
/** The subtypes of the armor, in the order of the SRD table. */
const ARMOR_ORDER = ["Light", "Medium", "Heavy", "Shield"];

/** The fields of an item besides its key, its name and its record. `place` is the place of the item in the engine list. */
const FIELDS: Record<PlainTypeWord, (key: string, record: Rec, place: number) => Partial<SrdTypeItem>> = {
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

/** The fields that have a value: a fact that an item does not have is absent. */
export const given = <T extends object>(fields: T): T => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;

/** The fields of a magic item, from its SRD or homebrew record. A type or a rarity that a homebrew record does not give is absent. */
function magicFields(record: Rec): ItemColumns & ItemFields {
  const [type, rarity] = [magicItemType(record), magicItemRarity(record)];
  return {
    ...(type !== "" && { subtype: magicTypeName(type), typeWord: type }),
    ...(rarity !== "" && { rarity: rarityName(rarity), rarityWord: rarity }),
    ...(needsAttunement(record) ? { attunement: "Yes", attunementWord: "yes" } : { attunement: "No", attunementWord: "no" }),
  };
}

/**
 * The SRD magic items: one for each name, not for each engine option ("Weapon, +1" has an option for each weapon). The
 * options of one name have the same type, rarity, attunement and description. The key is the key of the name.
 */
function srdMagicItems(records: readonly Rec[]): SrdTypeItem[] {
  const names = new Map<string, Rec[]>();
  for (const record of records) {
    const name = magicItemBaseName(record);
    names.set(name, [...(names.get(name) ?? []), record]);
  }
  return [...names].flatMap(([name, options]) => {
    const key = nameToKw(name);
    if (outsideSrd("magic-items", key)) return [];
    return [{ key, name, engineRecord: options[0]!, optionKeys: options.map((option) => String(option.key)), ...magicFields(options[0]!) }];
  });
}

/** The engine records of the base items of each magic item type that has them (loadBaseRecords), by the word of the type. */
export type BaseRecords = Readonly<Record<string, readonly Rec[]>>;

/** Loads the base records of the magic weapons and the magic armor. */
export async function loadBases(): Promise<BaseRecords> {
  const [weapon, armor] = await Promise.all([loadBaseRecords("magic-weapons"), loadBaseRecords("magic-armor")]);
  return { weapon, armor };
}

/** The homebrew magic items as items of the index, from the maps of the store. An item with no name has no key and is left out. */
export const homebrewMagicItems = (items: readonly object[], bases: BaseRecords): (SrdTypeItem & { record: Rec })[] =>
  items.flatMap((item) => {
    const [key, record] = [magicItemKey(item), item as Rec];
    if (key === "") return [];
    return [{ key, name: magicItemName(item), record, optionKeys: homebrewOptionKeys(record, bases[magicItemType(record)] ?? []), ...magicFields(record) }];
  });

/** Loads the SRD items of each item type, in the order of the engine lists, with the weight and the cost of the item data. */
export async function loadTypeItems(): Promise<Record<ItemWord, SrdTypeItem[]>> {
  const words = Object.keys(PLAIN_LISTS) as PlainTypeWord[];
  const [magicItems, lists] = await Promise.all([srdList("magic-items"), Promise.all(words.map((word) => srdList(PLAIN_LISTS[word]))), loadItemData()]);
  const items = words.map((word, i) => [
    word,
    lists[i]!.flatMap((record, place): SrdTypeItem[] => {
      const { key, name } = record;
      if (outsideSrd(word, key)) return [];
      const engineRecord = record as Rec;
      return [{ key, name, engineRecord, ...given({ ...FIELDS[word](key, engineRecord, place), ...weightAndCost(PLAIN_LISTS[word], key, engineRecord) }) }];
    }),
  ]);
  return { ...Object.fromEntries(items), "magic-items": srdMagicItems(magicItems as Rec[]) };
}

type Items = readonly (ItemColumns & ItemFields)[];

/** The words of a filter, as [word, name] of the items that have both, in the order of the names. */
function wordNames(items: Items, word: "categoryWord" | "typeWord" | "rarityWord", name: "category" | "subtype" | "rarity"): Option[] {
  const names = new Map(items.flatMap((item) => (item[word] && item[name] ? [[item[word], item[name]] as const] : [])));
  return [...names].sort((a, b) => a[1].localeCompare(b[1]));
}

/** A value of a filter: its word in the address, and its name. */
export type Option = [word: string, name: string];

/** The categories of the gear items, in the order of the names. */
export const gearCategories = (items: Items): Option[] => wordNames(items, "categoryWord", "category");

/** The types of the magic items, in the order of the names. */
export const magicTypes = (items: Items): Option[] => wordNames(items, "typeWord", "subtype");

/**
 * The rarities of the filter: those of the SRD in their order, then each other rarity of the items, such as "Artifact" of
 * a homebrew item. The SRD rarities show before the items load, so that no chip moves.
 */
export const magicRarities = (items: Items): Option[] => [
  ...new Map([...RARITIES.map((word): Option => [word, rarityName(word)]), ...wordNames(items, "rarityWord", "rarity")]),
];
