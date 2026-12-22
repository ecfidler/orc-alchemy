// The Inventory of a character (ORC-556, docs/design/inventory.md "The Inventory"): each item with what the list and
// the panel of the popup show, in the order of the box and the popup, and the values of the header boxes Weight,
// Attuned and Gold. A pure model: the caller gives the loaded data (use-inventory.ts).

import { MAGIC_ITEM_NS, magicItemKey, magicItemName, nameToKw, untag } from "../engine/content.ts";
import type { Built2014, Engine, StrictEntity } from "../engine/engine.ts";
import { customItems, storedItems } from "../engine/equipment.ts";
import type { AcPick } from "../engine/play.ts";
import { keyToName, UNNAMED_ITEM } from "../engine/sheet-text.ts";
import { type SpentCounts, spentCounts } from "../engine/spent.ts";
import { COIN_GP } from "../engine/srd51-items.ts";
import { keyOf, originPick, rootOf } from "../engine/strict.ts";
import type { Coins, WeightRules } from "../engine/weight-rules.ts";
import { itemWord, outsideSrd } from "./compendium-items.ts";
import {
  type Attunement,
  attunement,
  type EquipResult,
  equipItem,
  type ItemInfoOf,
  type ItemNameOf,
  type ItemsContext,
  isEquipped,
  itemInfo,
  wornPair,
} from "./equipped.ts";
import { allItemFacts, type ItemFacts, type ItemUses, itemSize, plannedCustomIds, type Size, variantEncumbrance } from "./facts.ts";
import { homebrewConsumable, homebrewUses } from "./homebrew-uses.ts";
import type { ViewedItem } from "./ItemView.tsx";
import {
  CUSTOM_LISTS,
  customIdentity,
  customType,
  ITEM_LISTS,
  type ItemList,
  type ItemType,
  itemIdentity,
  listType,
  MAGIC_LISTS,
  parseIdentity,
  sortItems,
} from "./identity.ts";
import { itemConsumable, itemUses, itemWeight } from "./item-data.ts";
import { magicItemList, type Rec } from "./item-lines.ts";
import { countOf, type ItemCount, type ItemOptionView, itemCountId, optionViews } from "./item-uses.ts";
import { type InventoryWeight, twoDecimals, weigh } from "./weight.ts";

/** The link of the panel to the Compendium entry of an item. */
export interface CompendiumLink {
  to: string;
  text: string;
}

/** One item of the Inventory, with what the list and the panel show. */
export interface InventoryItem {
  /** The identity (identity.ts). A custom item that the old app saved has no id yet: then the id that it gets (plannedCustomIds). */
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
  /** A homebrew magic item whose content is off or deleted (inventory.md "A left out item"). */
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
  /** The key of its line in the Equipment box of the sheet (SheetItem.key): the content key, or `<vector>:<place>`. */
  lineKey: string;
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
  /** The info of the items, for the writes of Equip and Attune and of the menu "Show AC for". */
  info: ItemInfoOf;
}

/** The name of an item of the Inventory by its list and key, for a toast; the name from the key for an item that is not there. */
export const inventoryNameOf =
  (inventory: Inventory): ItemNameOf =>
  (list, key) =>
    inventory.items.find((item) => item.identity === itemIdentity(list, key))?.name ?? keyToName(key);

/**
 * The change of the checkbox "Equipped" or "Attuned" of an item of the Inventory (equipItem), with its toast; null for
 * an item with no checkbox. `ctx` is the character of the change, with the info of the Inventory.
 */
export function equipInventoryItem(e: Engine, ctx: ItemsContext, inventory: Inventory, item: InventoryItem, on: boolean): EquipResult | null {
  const parts = item.control === null ? null : parseIdentity(item.identity);
  if (parts === null || !("list" in parts)) return null;
  return equipItem(e, ctx, parts.list, parts.key, on, inventoryNameOf(inventory));
}

/** What the Inventory needs, besides the character and its build. */
export interface InventoryData {
  /** The info of the items of the engine lists (itemInfoOf). The info of a homebrew magic item comes from its record in `homebrew`. */
  info: ItemInfoOf;
  /** The name of a content key: "crossbow-light" to "Crossbow, light". */
  itemName: (key: string) => string;
  /** The records of the homebrew magic items, by key. */
  homebrew?: ReadonlyMap<string, Rec>;
  /** The lb of one SRD item by its identity, from the engine lists (itemWeights). The item data of srd51.json wins over it. */
  engineWeights?: ReadonlyMap<string, number>;
  /** The identities of the engine's own magic items (engineMagicIds), which win over a homebrew magic item with the same option key. */
  engineMagic?: ReadonlySet<string>;
  /** The name of the Compendium entry of an SRD magic item, when it is not the name of the item: "Weapon, +1". */
  entryNames?: ReadonlyMap<string, string>;
  /** The weight rules of the port (engine/weight-rules.ts). */
  rules: WeightRules;
  /** The size of a race by its key, from the record of the race; undefined when the record has none. */
  raceSize?: (raceKey: string) => Size | undefined;
}

/** The size of a character with no race, or with a race whose record has no size. */
export const DEFAULT_SIZE: Size = "medium";

/** The built inventory of each engine list. other-magic-items is the built "magic-items". */
const BUILT_LISTS: Record<ItemList, "weapons" | "armor" | "equipment" | "treasure" | "magic-weapons" | "magic-armor" | "magic-items"> = {
  weapons: "weapons",
  armor: "armor",
  "magic-weapons": "magic-weapons",
  "magic-armor": "magic-armor",
  "other-magic-items": "magic-items",
  equipment: "equipment",
  treasure: "treasure",
};

const QUANTITY = "orcpub.dnd.e5.character.equipment/quantity";
const STRENGTH = "orcpub.dnd.e5.character/str";

const builtInventory = (built: Built2014, list: ItemList) => built[BUILT_LISTS[list]] ?? {};

/** The keys of the items that the build has in the list. */
export const builtKeys = (built: Built2014, list: ItemList): string[] => Object.keys(builtInventory(built, list));

/** The quantity of the item of the key in the built list; undefined when the build does not list it. */
export const builtQuantity = (built: Built2014, list: ItemList, key: string): number | undefined => {
  const value = builtInventory(built, list)[key]?.[QUANTITY];
  return value === undefined ? undefined : Number(value);
};

/** True when the character has a magic item, or stores one. */
export const hasMagicItems = (built: Built2014): boolean => MAGIC_LISTS.some((list) => Object.keys(builtInventory(built, list)).length > 0);

/**
 * The interactivity of a row (inventory.md "The count" and "Consumable"): its uses, and a count and options with the
 * quantity of the row, or Consumable, which has no count.
 */
function interactivity(identity: string, uses: ItemUses | undefined, consumable: boolean, quantity: number, spent: SpentCounts) {
  if (consumable) return { consumable: true as const, ...(uses && { uses }) };
  const count = countOf(uses, quantity, spent, itemCountId(identity));
  const options = optionViews(uses, identity, quantity, spent);
  return { ...(uses && { uses }), ...(count && { count }), ...(options.length > 0 && { options }) };
}

/** True when the facts hold uses or Consumable by hand. */
const byHand = (facts: ItemFacts) => facts.uses !== undefined || facts.consumable !== undefined;

/** The text of the link to the entry: with the name of the entry when it is not the name of the item. */
const linkText = (entry: string, name: string) => (entry === name ? "Open in the Compendium" : `Open "${entry}" in the Compendium`);

/**
 * The link to the Compendium entry of an SRD item (inventory.md "The item panel"): "Open in the Compendium", or with
 * the name of the entry when it is not the name of the item. None for treasure, which the Compendium does not have, and
 * none for an item outside SRD 5.1.
 */
export function compendiumLink(list: ItemList, key: string, name: string, entryName?: string): CompendiumLink | undefined {
  const word = itemWord(list);
  const entryKey = entryName === undefined ? key : nameToKw(entryName);
  if (word === undefined || outsideSrd(word, entryKey)) return undefined;
  const entry = entryName ?? name;
  return {
    to: `/compendium/${word}/srd/${encodeURIComponent(entryKey)}`,
    text: linkText(entry, name),
  };
}

/**
 * The link to the Compendium entry of a homebrew magic item (ORC-567), which is the entry of the item and not of one of
 * its base items: 'Open "Emberbrand" in the Compendium' for "Emberbrand, Longsword". The record is of an item that is on.
 */
export function homebrewLink(record: Rec, name: string): CompendiumLink {
  const entry = magicItemName(record);
  return { to: `/compendium/magic-items/homebrew/${encodeURIComponent(magicItemKey(record))}`, text: linkText(entry, name) };
}

/** What the readers of the rows share. */
interface Reader {
  ctx: ItemsContext;
  pair: AcPick;
  attuned: Attunement;
  facts: Map<string, ItemFacts>;
  spent: SpentCounts;
  data: InventoryData;
}

/** What the quantity of a row needs. */
interface RowReader {
  ctx: Pick<ItemsContext, "entity" | "built">;
  facts: Map<string, ItemFacts>;
}

/** The facts of an item; {} for none. */
const factsOf = (r: RowReader, identity: string): ItemFacts => r.facts.get(identity) ?? {};

/**
 * The keys of an engine list with the quantity of each row: the stored items and the items of the built list, without
 * a removed item of a starting equipment pick. A magic weapon or a magic armor is not one of the other magic items, also
 * when the built "magic-items" has it. The quantity of an item of a pick can be changed in its facts.
 */
function listRows(r: RowReader, list: ItemList): { key: string; quantity: number }[] {
  const { entity, built } = r.ctx;
  const builtItems = builtInventory(built, list);
  const stored = new Map(storedItems(entity, list).map((item) => [item.key, item.quantity]));
  const elsewhere =
    list === "other-magic-items"
      ? new Set([...Object.keys(builtInventory(built, "magic-weapons")), ...Object.keys(builtInventory(built, "magic-armor"))])
      : null;
  return [...new Set([...stored.keys(), ...Object.keys(builtItems)])].flatMap((key) => {
    const picked = factsOf(r, itemIdentity(list, key)).picked;
    // A stored item that a pick also gives: the build has the quantity of the pick, thus its picked facts come first.
    if (stored.has(key)) return [{ key, quantity: picked?.quantity ?? Number(builtItems[key]?.[QUANTITY] ?? stored.get(key)) }];
    if (elsewhere?.has(key) || picked?.removed) return [];
    return [{ key, quantity: picked?.quantity ?? Number(builtItems[key]?.[QUANTITY] ?? 1) }];
  });
}

/** The subtypes of a magic weapon or armor that name a group of base items, or no base, as the engine reads them. */
const GROUP_SUBTYPES = ["all", "other", "axe", "sword", "staff", "light", "medium", "heavy"];

/** The one base item of a homebrew magic weapon or armor whose subtypes name one item key; undefined for none or more. */
function oneBase(record: Rec): string | undefined {
  const raw = record[`~:${MAGIC_ITEM_NS}subtypes`];
  const subtypes = (Array.isArray(raw) ? raw : []).map(untag);
  return subtypes.length === 1 && !GROUP_SUBTYPES.includes(subtypes[0]) ? subtypes[0] : undefined;
}

/** The list of the base items of a magic weapon or armor list. */
const baseListOf = (list: ItemList): "weapons" | "armor" | undefined => (list === "magic-weapons" ? "weapons" : list === "magic-armor" ? "armor" : undefined);

/** A homebrew magic item of a row: its record, if the row has its own name, and the key of its base weapon or armor. */
interface HomebrewOf {
  record: Rec;
  ownName: boolean;
  base?: BaseItem;
}

/** The base weapon or armor of a homebrew magic item, by its list and key. */
interface BaseItem {
  list: "weapons" | "armor";
  key: string;
}

/**
 * The base item of an engine option of a homebrew magic weapon or armor, by the key of the option and the key of the
 * item: the one base for the key of the item, else the rest of "<key>-<base>". Undefined for another magic item.
 */
function homebrewBase(list: ItemList, key: string, own: string, record: Rec): BaseItem | undefined {
  const baseList = baseListOf(list);
  const base = key === own ? oneBase(record) : key.slice(own.length + 1);
  return baseList && base ? { list: baseList, key: base } : undefined;
}

/**
 * The homebrew magic item of a row; undefined for an option key that the engine's own list has, because the character
 * then has the item of the engine. The engine keys a homebrew weapon or armor with one base by the key of the item,
 * and one with more bases by "<key>-<base>", named "<item>, <base>". A row of that form is of the homebrew item when
 * the item goes in the list of the row, and the engine names it so or its base is a weapon or armor with a weight.
 */
function homebrewOf(r: Pick<Reader, "data">, list: ItemList, key: string): HomebrewOf | undefined {
  const homebrew = r.data.homebrew;
  if (!MAGIC_LISTS.includes(list) || homebrew === undefined || r.data.engineMagic?.has(itemIdentity(list, key))) return undefined;
  const baseList = baseListOf(list);
  const record = homebrew.get(key);
  if (record !== undefined) {
    return { record, ownName: true, base: homebrewBase(list, key, key, record) };
  }
  if (baseList === undefined) return undefined;
  const name = r.data.itemName(key);
  const isBase = (base: string) => itemWeight(baseList, base, r.data.engineWeights?.get(itemIdentity(baseList, base))) !== undefined;
  let found: { own: string; record: Rec } | undefined;
  for (const [own, other] of homebrew) {
    if (magicItemList(other) !== list || !key.startsWith(`${own}-`) || own.length <= (found?.own.length ?? -1)) continue;
    if (name.startsWith(`${magicItemName(other)}, `) || isBase(key.slice(own.length + 1))) found = { own, record: other };
  }
  if (found === undefined) return undefined;
  return { record: found.record, ownName: false, base: homebrewBase(list, key, found.own, found.record) };
}

/**
 * The info of each item, also of the homebrew magic items: each row of a homebrew item has the attunement of its record,
 * and a row whose base item is the Shield is a shield.
 */
const infoWithHomebrew =
  (data: InventoryData): ItemInfoOf =>
  (list, key) => {
    const homebrew = homebrewOf({ data }, list, key);
    if (homebrew === undefined) return data.info(list, key);
    const info = itemInfo(homebrew.record);
    return { ...info, shield: info.shield || homebrew.base?.key === "shield" };
  };

/** The lb of one item: a homebrew magic weapon or armor has the weight of its base item, and treasure none. */
function weightOf(list: ItemList, key: string, base: BaseItem | undefined, engineWeights: InventoryData["engineWeights"]): number | undefined {
  if (list === "treasure") return undefined;
  const [weightList, weightKey] = base ? [base.list, base.key] : [list, key];
  return itemWeight(weightList, weightKey, engineWeights?.get(itemIdentity(weightList, weightKey)));
}

/** The lb of one engine option of a homebrew magic item, for the list to add from, by the rule of the row. */
export const homebrewWeight = (list: ItemList, key: string, record: Rec, engineWeights: InventoryData["engineWeights"]): number | undefined =>
  weightOf(list, key, homebrewBase(list, key, magicItemKey(record), record), engineWeights);

/** The row of an SRD item, a homebrew magic item, or an item of a pick. */
function engineItem(r: Reader, list: ItemList, key: string, quantity: number): InventoryItem {
  const identity = itemIdentity(list, key);
  const own = factsOf(r, identity);
  const magic = MAGIC_LISTS.includes(list);
  // The engine leaves out a stored magic item whose content is off or deleted.
  const leftOut = magic && !Object.hasOwn(builtInventory(r.ctx.built, list), key);
  const homebrew = homebrewOf(r, list, key);
  const record = homebrew?.record;
  const name = (homebrew?.ownName && magicItemName(homebrew.record)) || r.data.itemName(key);
  const usable = !leftOut;
  const uses = itemUses(list, key, { byHand: own.uses, homebrew: record && homebrewUses(record) });
  const consumable = itemConsumable(list, key, { byHand: own.consumable, homebrew: record && homebrewConsumable(record) });
  return {
    identity,
    name,
    type: listType(list),
    quantity,
    equipped: usable && isEquipped(r.ctx, list, key, r.pair),
    attuned: magic && usable && r.attuned.keys.includes(key),
    control: !usable || list === "equipment" || list === "treasure" ? null : magic && r.ctx.info(list, key).attunement ? "Attuned" : "Equipped",
    leftOut,
    homebrew: record !== undefined || leftOut,
    view: record ? { list, key, record } : { list, key },
    ...(own.notes && { notes: own.notes }),
    ...(byHand(own) && { usesByHand: true as const }),
    ...(usable && interactivity(identity, uses, consumable, quantity, r.spent)),
    weight: weightOf(list, key, homebrew?.base, r.data.engineWeights),
    ...(usable && { link: record ? homebrewLink(record, name) : compendiumLink(list, key, name, r.data.entryNames?.get(key)) }),
    lineKey: key,
  };
}

/**
 * The rows of the custom items. A custom item that the old app saved has no id, thus no facts yet. Its identity has the
 * id that its first write gives it (plannedCustomIds), so the panel keeps the item after that write. A copy of a stored
 * id gets a planned id too, so that the two items have two identities.
 */
function customRows(r: Reader): InventoryItem[] {
  const planned = plannedCustomIds(r.ctx.entity);
  return CUSTOM_LISTS.flatMap((list) =>
    customItems(r.ctx.entity, list).map((item, place): InventoryItem => {
      const identity = customIdentity(planned.get(list)?.get(place) ?? item.id!);
      const own = item.id === null ? {} : factsOf(r, identity);
      const type = customType(list);
      return {
        identity,
        name: item.name.trim() || UNNAMED_ITEM,
        type,
        quantity: item.quantity,
        equipped: false,
        attuned: false,
        control: null,
        leftOut: false,
        homebrew: false,
        view: { custom: type === "treasure" ? "treasure" : "gear", facts: own },
        ...(own.notes && { notes: own.notes }),
        ...(byHand(own) && { usesByHand: true as const }),
        ...interactivity(identity, own.uses, own.consumable ?? false, item.quantity, r.spent),
        weight: own.weight,
        lineKey: `${list}:${place}`,
      };
    }),
  );
}

/** True for a coin: cp, sp, ep, gp or pp in the treasure list. */
export const isCoin = (list: ItemList, key: string) => list === "treasure" && Object.hasOwn(COIN_GP, key);

/** The five counts of the coins in the treasure rows; 0 for a coin that is not there. */
function countCoins(r: RowReader): Coins {
  const coins: Coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  for (const { key, quantity } of listRows(r, "treasure")) if (isCoin("treasure", key)) coins[key as keyof Coins] = Math.max(0, quantity);
  return coins;
}

/** The five counts of the coins of a character (inventory.md "Coins"). `built` is the build of `entity`. */
export const coinsOf = (entity: StrictEntity, built: Built2014): Coins => countCoins({ ctx: { entity, built }, facts: allItemFacts(entity) });

/** The worth of the coins in gp, to two decimals. */
const worthOf = (coins: Coins) => twoDecimals(Object.entries(coins).reduce((gold, [coin, count]) => gold + COIN_GP[coin]! * count, 0));

/**
 * The Inventory of a character. The coins are not rows: the Gold box shows their worth, the coin popup their counts,
 * and the weight counts them with the coin rule of the port.
 */
export function inventoryOf(entity: StrictEntity, built: Built2014, data: InventoryData): Inventory {
  const ctx: ItemsContext = { entity, built, info: infoWithHomebrew(data) };
  const pair = wornPair(entity, built);
  const r: Reader = { ctx, pair, attuned: attunement(ctx, pair), facts: allItemFacts(entity), spent: spentCounts(entity), data };
  const engineItems = ITEM_LISTS.flatMap((list) =>
    listRows(r, list)
      .filter(({ key }) => !isCoin(list, key))
      .map(({ key, quantity }) => engineItem(r, list, key, quantity)),
  );
  const items = [...engineItems, ...customRows(r)];
  const coins = countCoins(r);
  const racePick = originPick(rootOf(entity), "race");
  const race = racePick && keyOf(racePick);
  const size = itemSize(entity) ?? (race === undefined ? undefined : data.raceSize?.(race)) ?? DEFAULT_SIZE;
  return {
    items: sortItems(items),
    attunement: r.attuned,
    coins,
    gold: worthOf(coins),
    weight: weigh(items, coins, { strength: built.abilities[STRENGTH] ?? 10, size, variant: variantEncumbrance(entity) }, data.rules),
    info: ctx.info,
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
