// The item types of the Compendium (ORC-566, docs/design/compendium.md "The item types"): the words of each type, and
// its SRD items with the text of the list columns. The items come from the records of the 2014 engine, less the names
// outside SRD 5.1. No pack holds an item of these types. The homebrew magic items are in a store of their own (ORC-567).

import { nameToKey } from "@orc-alchemy/engine/2014/stored";
import { magicItemKey, magicItemName } from "../engine/content.ts";
import { type ArmorRecord2014, type EquipmentRecord2014, engine2014, type StoredMap, type WeaponRecord2014 } from "../engine/engine-2014.ts";
import { ITEM_WORDS, type ItemWord, outsideSrd } from "../items/compendium-items.ts";
import { homebrewFacts, homebrewList, homebrewOptionKeys, type Rec } from "../items/homebrew-magic-items.ts";
import type { ItemList } from "../items/identity.ts";
import {
  armorClassText,
  armorSubtype,
  damageText,
  gearCategoryName,
  type MagicFacts,
  magicFacts,
  magicTypeName,
  propertiesText,
  RARITIES,
  rarityName,
  srdMagicItems,
  stealthText,
  strengthText,
  weaponSubtype,
} from "../items/item-lines.ts";
import { weightAndCost } from "../items/weight-cost.ts";

export const isItemType = (word: string): word is ItemWord => (ITEM_WORDS as readonly string[]).includes(word);

/** The item types whose items are each one record of the engine. */
type PlainTypeWord = Exclude<ItemWord, "magic-items">;

/** The heading of each item type and its words in a sentence. */
export const ITEM_TYPES: Record<ItemWord, { name: string; one: string; many: string }> = {
  weapons: { name: "Weapons", one: "weapon", many: "weapons" },
  armor: { name: "Armor", one: "armor item", many: "armor items" },
  gear: { name: "Gear", one: "gear item", many: "gear items" },
  "magic-items": { name: "Magic items", one: "magic item", many: "magic items" },
};

/** The item list of each type but the magic items, which have three. The engine names the records by the same word. */
export const PLAIN_LISTS = { weapons: "weapons", armor: "armor", gear: "equipment" } as const satisfies Record<PlainTypeWord, ItemList>;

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
  /** A magic item: its item list. */
  list?: ItemList;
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
  /** A magic item: the keys of its options. */
  optionKeys?: readonly string[];
}

type Records = { weapons: WeaponRecord2014; armor: ArmorRecord2014; equipment: EquipmentRecord2014 };

/** An SRD item of an item type. */
export interface SrdTypeItem extends ItemColumns, ItemFields {
  key: string;
  name: string;
}

/** The subtypes of the weapons, in the order of the SRD table. */
const WEAPON_ORDER = ["Simple melee", "Simple ranged", "Martial melee", "Martial ranged"];
/** The subtypes of the armor, in the order of the SRD table. */
const ARMOR_ORDER = ["Light", "Medium", "Heavy", "Shield"];

/** The fields of a weapon besides its key, its name, its weight and its cost. */
function weaponFields(record: WeaponRecord2014): Partial<SrdTypeItem> {
  const subtype = weaponSubtype(record);
  return { subtype, damage: damageText(record), properties: propertiesText(record), order: WEAPON_ORDER.indexOf(subtype) };
}

/** The fields of an armor. `place` is the place of the item in the list of the engine. */
function armorFields(record: ArmorRecord2014, place: number): Partial<SrdTypeItem> {
  const subtype = armorSubtype(record);
  return {
    subtype,
    armorClass: armorClassText(record),
    strength: strengthText(record),
    stealth: stealthText(record),
    // In one subtype, the engine list has the order of the SRD table: Hide before Breastplate.
    order: ARMOR_ORDER.indexOf(subtype) * 100 + place,
  };
}

const gearFields = ({ category }: EquipmentRecord2014): Partial<SrdTypeItem> => ({
  category: gearCategoryName(category),
  // The two tool categories have one name, "Tool", so they are one category of the filter.
  categoryWord: category === "misc-tool" ? "tool" : category,
});

/** The fields that have a value: a fact that an item does not have is absent. */
export const given = <T extends object>(fields: T): T => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;

/** The fields of a magic item. A type or a rarity that a homebrew item does not have is absent. */
const magicFields = ({ type, rarity, attunement }: MagicFacts): ItemColumns & ItemFields => ({
  ...(type !== "" && { subtype: magicTypeName(type), typeWord: type }),
  ...(rarity !== "" && { rarity: rarityName(rarity), rarityWord: rarity }),
  ...(attunement === undefined ? { attunement: "No", attunementWord: "no" } : { attunement: "Yes", attunementWord: "yes" }),
});

/**
 * The SRD magic items: one for each name, not for each option ("Weapon, +1" has an option for each weapon). The options of
 * one name have the same type, rarity, attunement and description. The key is the key of the name.
 */
const magicItems = (): SrdTypeItem[] =>
  [...srdMagicItems()].flatMap(([name, options]) => {
    const key = nameToKey(name);
    if (outsideSrd("magic-items", key)) return [];
    const { record } = options[0];
    return [{ key, name, list: record.list, optionKeys: options.map((option) => option.record.key), ...magicFields(magicFacts(record)) }];
  });

/** The homebrew magic items as items of the index, from the maps of the store. An item with no name has no key and is left out. */
export const homebrewMagicItems = (items: readonly StoredMap[]): (SrdTypeItem & { record: Rec })[] =>
  items.flatMap((item) => {
    const [key, record] = [magicItemKey(item), item as Rec];
    if (key === "") return [];
    return [
      { key, name: magicItemName(item), record, list: homebrewList(record), optionKeys: homebrewOptionKeys(record), ...magicFields(homebrewFacts(record)) },
    ];
  });

/** The SRD items of a type that is not the magic items, in the order of the engine list. */
function plainItems<W extends PlainTypeWord>(
  word: W,
  fields: (record: Records[(typeof PLAIN_LISTS)[W]], place: number) => Partial<SrdTypeItem>,
): SrdTypeItem[] {
  return engine2014()
    .listRecords(PLAIN_LISTS[word])
    .flatMap(({ key, record }, place) => {
      if (outsideSrd(word, key)) return [];
      return [{ key, name: record.name, ...given({ ...fields(record as Records[(typeof PLAIN_LISTS)[W]], place), ...weightAndCost(record) }) }];
    });
}

/** The SRD items of each item type. The engine is loaded. */
export const srdTypeItems = (): Record<ItemWord, SrdTypeItem[]> => ({
  weapons: plainItems("weapons", weaponFields),
  armor: plainItems("armor", armorFields),
  gear: plainItems("gear", gearFields),
  "magic-items": magicItems(),
});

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
