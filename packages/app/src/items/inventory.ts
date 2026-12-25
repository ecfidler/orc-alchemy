// The Inventory of a character (ORC-556, docs/design/inventory.md "The Inventory"): each item with what the list and
// the panel of the popup show, in the order of the box and the popup, and the values of the header boxes Weight,
// Attuned and Gold. The engine gives the items, their uses, the attunement, the coins and the weight.

import { isStoredMap, nameToKey } from "@orc-alchemy/engine/2014/stored";
import type { Character2014 } from "../engine/character-2014.ts";
import { magicItemKey, magicItemName } from "../engine/content.ts";
import { type Coins, type Content, engine2014, type InventoryItem2014, type ItemUsesEntry2014 } from "../engine/engine-2014.ts";
import { isPickedPack } from "../engine/equipment.ts";
import { keyToName, UNNAMED_ITEM } from "../engine/sheet-text.ts";
import { itemWord, outsideSrd } from "./compendium-items.ts";
import { type Attunement, attunementOf } from "./equipped.ts";
import { compact, type ItemUses, shownUses } from "./facts.ts";
import type { Rec } from "./homebrew-magic-items.ts";
import type { ViewedItem } from "./ItemView.tsx";
import { ITEM_LISTS, type ItemList, type ItemType, isItemList, itemIdentity, listType, MAGIC_LISTS, sortItems } from "./identity.ts";
import { countOf, type ItemCount, type ItemOptionView, itemCountId, optionViews } from "./item-uses.ts";
import type { ItemSource } from "./uses-form.ts";
import { type InventoryWeight, weightOf } from "./weight.ts";

/** The link of the panel to the Compendium entry of an item. */
export interface CompendiumLink {
  to: string;
  text: string;
}

/** One item of the Inventory, with what the list and the panel show. */
export interface InventoryItem {
  /** The identity (identity.ts). A custom item with no id yet has the one that its first change gives it. */
  identity: string;
  name: string;
  type: ItemType;
  quantity: number;
  /** In use now: the item is in the group Equipped. Only a weapon, an armor or shield, or a magic item. */
  equipped: boolean;
  /** One of the attuned items of the attunement. */
  attuned: boolean;
  /**
   * The checkbox of the panel (inventory.md "Equip and Attune"): "Attuned" for a magic item that needs attunement,
   * "Equipped" for another weapon, armor, shield or magic item; null for gear, treasure, a custom item and a left out item.
   */
  control: EquipControl | null;
  /** An item that no content has: a homebrew magic item whose content is off or deleted (inventory.md "A left out item"). */
  leftOut: boolean;
  /** A homebrew magic item. */
  homebrew: boolean;
  /** What the item view draws. */
  view: ViewedItem;
  /** The Notes of the user. */
  notes?: string;
  /**
   * The facts hold uses or Consumable that the user set by hand: a remove asks first (inventory.md "Remove an item"),
   * and the panel has the link back to the source. For a custom item, its uses fields.
   */
  usesByHand?: true;
  /** The uses of the first source that has them (inventory.md "The source of the uses"); the start of the uses form. */
  uses?: ItemUses;
  /** The uses and Consumable of its record, which the uses by hand replace. A custom item has none. */
  source?: ItemSource;
  /** One use takes 1 from the quantity: the item has a Use button and no count (inventory.md "Consumable"). */
  consumable?: true;
  /** The count of the uses; none for an item with no amount, and for a consumable item. */
  count?: ItemCount;
  /** The options below the count; none for an item with no option. */
  options?: ItemOptionView[];
  /** The lb of one item; none for an item with no weight. */
  weight?: number;
  /** The link to the Compendium entry; none for an item with no entry. */
  link?: CompendiumLink;
}

/** The checkbox of the item panel: its label. */
export type EquipControl = "Equipped" | "Attuned";

/** The Inventory: the items in the order of the box and the popup, and the values of the header boxes. */
export interface Inventory {
  /** The items, without the coins: the coins are the Gold box, not rows (inventory.md "The item types"). */
  items: InventoryItem[];
  attunement: Attunement;
  /** The five counts of the coins. */
  coins: Coins;
  /** The worth of all coins in gp, to two decimals. */
  gold: number;
  weight: InventoryWeight;
}

/**
 * The interactivity of a row (inventory.md "The count" and "Consumable"): its uses, and a count and options with the
 * quantity of the row, or Consumable, which has no count.
 */
function interactivity(identity: string, uses: ItemUses | undefined, consumable: boolean, quantity: number, spent: Character2014["play"]["spent"]) {
  if (consumable) return { consumable: true as const, ...(uses && { uses }) };
  const count = countOf(uses, quantity, spent, itemCountId(identity));
  const options = optionViews(uses, identity, quantity, spent);
  return { ...(uses && { uses }), ...(count && { count }), ...(options.length > 0 && { options }) };
}

/** The text of the link to the entry: with the name of the entry when it is not the name of the item. */
const linkText = (entry: string, name: string) => (entry === name ? "Open in the Compendium" : `Open "${entry}" in the Compendium`);

/**
 * The link to the Compendium entry of an SRD item (inventory.md "The item panel"): "Open in the Compendium", or with
 * the name of the entry when it is not the name of the item. None for an item outside
 * SRD 5.1 and for treasure, which the Compendium does not have.
 */
export function compendiumLink(list: ItemList, key: string, name: string, entryName?: string): CompendiumLink | undefined {
  const word = itemWord(list);
  const entryKey = entryName === undefined ? key : nameToKey(entryName);
  if (word === undefined || outsideSrd(word, entryKey)) return undefined;
  return { to: `/compendium/${word}/srd/${encodeURIComponent(entryKey)}`, text: linkText(entryName ?? name, name) };
}

/**
 * The link to the Compendium entry of a homebrew magic item (ORC-567), which is the entry of the item and not of one of
 * its base items: 'Open "Emberbrand" in the Compendium' for "Emberbrand, Longsword". The record is of an item that is on.
 */
export function homebrewLink(record: Rec, name: string): CompendiumLink {
  const entry = magicItemName(record);
  return { to: `/compendium/magic-items/homebrew/${encodeURIComponent(magicItemKey(record))}`, text: linkText(entry, name) };
}

const recordsByItems = new WeakMap<object, ReadonlyMap<string, Rec>>();

/** The stored records of the homebrew magic items of a content, by key. The item view draws a homebrew item from it. */
export function homebrewRecords({ magicItems }: Content): ReadonlyMap<string, Rec> {
  if (!Array.isArray(magicItems)) return new Map();
  let records = recordsByItems.get(magicItems);
  if (records === undefined) {
    records = new Map(magicItems.filter(isStoredMap).map((item) => [magicItemKey(item), item as Rec]));
    recordsByItems.set(magicItems, records);
  }
  return records;
}

/** What the readers of the rows share. */
interface Reader {
  character: Character2014;
  homebrew: ReadonlyMap<string, Rec>;
  uses: ReadonlyMap<string, ItemUsesEntry2014>;
}

/** The unit "use" of a homebrew record is the default of the writer, thus it is no name of a unit. */
const withoutDefaultUnit = (uses: ItemUses | undefined) => (uses?.unit === "use" ? { ...uses, unit: undefined } : uses);

/** The magic item of a row: its attunement, its link and, for a homebrew item, its stored record. */
function magicParts({ character: { content }, homebrew }: Reader, list: ItemList, { key, name, layer }: InventoryItem2014) {
  const { findRecord2014, magicItemFamily } = engine2014();
  const record = findRecord2014(content, "magicItems", key);
  const entry = record ? magicItemFamily(content, record).name : name;
  // An option of a homebrew weapon or armor has the key of its name, "<item>, <base>".
  const own = layer === "built-in" ? undefined : (homebrew.get(key) ?? homebrew.get(nameToKey(entry)));
  const link = own ? homebrewLink(own, name) : layer === "built-in" ? compendiumLink(list, key, name, entry === name ? undefined : entry) : undefined;
  return { attunement: record?.attunement === true, own, link };
}

/** The row of an SRD item, a homebrew magic item, or an item of a pick. */
function engineItem(r: Reader, list: ItemList, row: InventoryItem2014): InventoryItem {
  const { entity, built, play } = r.character;
  const { key, name, quantity } = row;
  const identity = itemIdentity(list, key);
  const magic = MAGIC_LISTS.includes(list) ? magicParts(r, list, row) : undefined;
  const isHomebrew = magic !== undefined && row.layer !== "built-in";
  const shown = (uses: ItemUsesEntry2014["uses"]) => {
    const all = uses && shownUses(uses);
    return isHomebrew ? withoutDefaultUnit(all) : all;
  };
  const facts = engine2014().itemFactsOf(entity, identity);
  const entry = r.uses.get(itemCountId(identity));
  // The uses by hand can be the shape for no uses, which has no entry: the form then starts empty.
  const uses = facts.uses ? shownUses(facts.uses) : shown(entry?.uses);
  const link = magic ? magic.link : compendiumLink(list, key, name);
  const equips = list !== "equipment" && list !== "treasure";
  const isAttuned = magic !== undefined && built.attunedItems.includes(key);
  return {
    identity,
    name,
    type: listType(list),
    quantity,
    // Attuned is the equipped state of an item that needs attunement, also of an armor beside the worn one.
    equipped: equips && (row.equipped !== false || isAttuned),
    attuned: isAttuned,
    control: !equips ? null : magic?.attunement ? "Attuned" : "Equipped",
    leftOut: false,
    homebrew: isHomebrew,
    view: { list, key, ...(magic?.own && { record: magic.own }) },
    ...(row.notes && { notes: row.notes }),
    ...((facts.uses !== undefined || facts.consumable !== undefined) && { usesByHand: true as const }),
    ...((row.uses || row.consumed !== undefined) && { source: { uses: shown(row.uses), consumable: row.consumed } }),
    ...interactivity(identity, uses, entry?.consumed ?? false, quantity, play.spent),
    // The things in a pack have the weight, and treasure has none.
    weight: row.isPackContainer || list === "treasure" ? undefined : row.weight,
    ...(link && { link }),
  };
}

/** The row of a custom item. */
function customItem(r: Reader, row: InventoryItem2014): InventoryItem {
  const { entity, play } = r.character;
  const { identity = "", type: kind = "gear", notes, weight, cost, quantity } = row;
  const byHand = engine2014().itemFactsOf(entity, identity);
  const entry = r.uses.get(itemCountId(identity));
  const uses = byHand.uses ? shownUses(byHand.uses) : entry?.uses && shownUses(entry.uses);
  const consumable = byHand.consumable ?? row.consumed;
  const isUsable = uses !== undefined || consumable !== undefined;
  return {
    identity,
    name: row.name.trim() || UNNAMED_ITEM,
    type: kind,
    quantity,
    equipped: false,
    attuned: false,
    control: null,
    leftOut: false,
    homebrew: false,
    view: { custom: kind, facts: compact({ weight, cost, notes, uses, consumable }) ?? {} },
    ...(notes && { notes }),
    ...(isUsable && { usesByHand: true as const }),
    ...interactivity(identity, uses, consumable ?? false, quantity, play.spent),
    weight,
  };
}

/** The items that the entity stores and that no content has. The build has no row of them. */
function leftOutItems({ entity, content, built }: Character2014): InventoryItem[] {
  const { optionsAt, readItemValue, itemFactsOf, findRecord2014 } = engine2014();
  const rows = new Set(built.inventory.map((row) => row.identity));
  return ITEM_LISTS.flatMap((list) =>
    optionsAt(entity, [list]).flatMap(({ key, value }): InventoryItem[] => {
      const identity = itemIdentity(list, key);
      if (rows.has(identity) || (list === "treasure" && findRecord2014(content, "treasure", key))) return [];
      const { notes, uses, consumable } = itemFactsOf(entity, identity);
      return [
        {
          identity,
          name: keyToName(key),
          type: listType(list),
          quantity: readItemValue(value).quantity,
          equipped: false,
          attuned: false,
          control: null,
          leftOut: true,
          homebrew: true,
          view: { list, key },
          ...(notes && { notes }),
          ...((uses !== undefined || consumable !== undefined) && { usesByHand: true as const }),
        },
      ];
    }),
  );
}

/**
 * The Inventory of a character that builds against `content`. The coins are not rows: the Gold box shows their worth, and
 * the coin popup their counts.
 */
export function inventoryOf(character: Character2014, content: Content): Inventory {
  const { built } = character;
  const reader: Reader = { character, homebrew: homebrewRecords(content), uses: new Map(built.itemUses.map((entry) => [entry.id, entry])) };
  const rows = built.inventory.filter((row) => !isPickedPack(character.entity, row));
  const items = rows.map((row) => (isItemList(row.list) ? engineItem(reader, row.list, row) : customItem(reader, row)));
  return {
    items: sortItems([...items, ...leftOutItems(character)]),
    attunement: attunementOf(character),
    coins: built.coins,
    gold: built.totalGoldValue,
    weight: weightOf(character),
  };
}

// The list of the popup (inventory.md "The list").

/** A group of the list: "Equipped", then the item types. */
export interface InventoryGroup {
  heading: string;
  items: InventoryItem[];
}

const TYPE_HEADINGS: Record<ItemType, string> = { weapon: "Weapons", armor: "Armor", "magic-item": "Magic items", gear: "Gear", treasure: "Treasure" };

/** The heading of the group of an item. */
const headingOf = (item: InventoryItem) => (item.equipped ? "Equipped" : TYPE_HEADINGS[item.type]);

/**
 * The groups of the list, from the items in their order, and with a search the items whose name has the text. The
 * group Equipped is first, then Weapons, Armor, Magic items, Gear and Treasure. An empty group is not in the list.
 */
export function inventoryGroups(items: readonly InventoryItem[], query = ""): InventoryGroup[] {
  const text = query.trim().toLocaleLowerCase();
  const groups: InventoryGroup[] = [];
  for (const item of items) {
    if (text !== "" && !item.name.toLocaleLowerCase().includes(text)) continue;
    const heading = headingOf(item);
    const last = groups.at(-1);
    if (last?.heading === heading) last.items.push(item);
    else groups.push({ heading, items: [item] });
  }
  return groups;
}

/** The mark of a count: "7 / 10". */
export const countText = (count: ItemCount) => `${count.left} / ${count.count}`;

/** A unit with its number: "1 charge", "10 charges". */
const unitWord = (unit: string, n: number) => (n === 1 ? unit : `${unit}s`);

/** How a count reads to a screen reader: "7 of 10 charges left". */
export const countReading = (count: ItemCount) => `${count.left} of ${count.count} ${unitWord(count.unit, count.count)} left`;
