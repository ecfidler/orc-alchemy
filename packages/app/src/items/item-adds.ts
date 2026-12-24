// The list to add from and the writes of an add (ORC-559, docs/design/inventory.md "Add an item" and "The custom
// item"), as a pure model and pure changes of the strict entity.
//
// * The rows come from the options of the item lists of the template, so the homebrew magic items that are on are
//   there too. A magic item has one row for each name, not for each engine option: "Weapon, +1" is one row with an
//   option for each base item.
// * An add of an item that the character has takes 1 more. A new item is stored with the quantity 1, not equipped.
// * A custom item is an element of custom-equipment (Gear) or custom-treasure (Treasure) with its name, its quantity
//   and its id. The weight of one, the cost and the notes are in its facts.
import { magicItemKey, magicItemName } from "../engine/content.ts";
import type { Built2014, Engine, StrictEntity } from "../engine/engine.ts";
import { addNamedCustomItem, changeCustomItem, moveCustomItem, storedItems, storeNewItem, writeWornPair } from "../engine/equipment.ts";
import { wornPair } from "./equipped.ts";
import { changeItemFacts, type ItemUses, itemFacts, withCustomIds } from "./facts.ts";
import { type CustomList, customIdentity, type ItemList, itemIdentity, MAGIC_LISTS, parseIdentity } from "./identity.ts";
import { homebrewWeight, type InventoryItem } from "./inventory.ts";
import { refOf, setItemQuantity } from "./item-changes.ts";
import { magicItemBaseName, magicItemList, type Rec } from "./item-lines.ts";

/** The types of the list to add from. Treasure has no type row: the coins have their own popup. */
export type AddType = "weapon" | "armor" | "magic-item" | "gear";

/** The type rows of the start view, in their order, with the engine lists of each. */
export const ADD_TYPES: readonly { type: AddType; heading: string; lists: readonly ItemList[] }[] = [
  { type: "weapon", heading: "Weapons", lists: ["weapons"] },
  { type: "armor", heading: "Armor", lists: ["armor"] },
  { type: "magic-item", heading: "Magic items", lists: MAGIC_LISTS },
  { type: "gear", heading: "Gear", lists: ["equipment"] },
];

/** One engine option of a row: its list and key, its name, and for a magic item with more options, its base item. */
export interface AddOption {
  list: ItemList;
  key: string;
  name: string;
  /** The name of the base item: "Club" for "Club +1" of "Weapon, +1". */
  base: string;
  /** The lb of one of a homebrew magic item, whose record has no weight: that of its base item, as in the Inventory. */
  weight?: number;
}

/** A row of the list to add from. */
export interface AddRow {
  /** The identity of the one option, or `magic/<name>` for a magic item name with more options. */
  id: string;
  type: AddType;
  name: string;
  options: AddOption[];
  /** A homebrew magic item. */
  homebrew: boolean;
  /** The record of a homebrew magic item, for the item view. */
  record?: Rec;
}

/** The part of a top-level selection of the template that the rows need. */
export interface ShapeList {
  key: string;
  options: readonly { key: string; name: string }[];
}

const byName = (a: { name: string }, b: { name: string }) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());

/** The base item of an engine option of a magic item: the weapon or armor of its record, else the rest of its name. */
function baseOf(name: string, option: { key: string; name: string }, record: Rec | undefined, baseNames: ReadonlyMap<string, string>) {
  const baseKey = record?.["base-key"] ?? record?.["base-armor"];
  const known = typeof baseKey === "string" ? baseNames.get(baseKey) : undefined;
  if (known) return known;
  return option.name.startsWith(`${name}, `) ? option.name.slice(name.length + 2) : option.name;
}

/** What the rows of a magic item need: the SRD records by the identity of their option, the homebrew items, the names of the base items, and the weights of the engine lists. */
interface MagicSource {
  srd: ReadonlyMap<string, Rec>;
  own: readonly { key: string; name: string; record: Rec }[];
  baseNames: ReadonlyMap<string, string>;
  engineWeights?: ReadonlyMap<string, number>;
}

/** Puts an engine option of a magic item in the row of its name: a new row for the first option of a name. */
function addMagicOption(source: MagicSource, groups: Map<string, AddRow>, list: ItemList, option: { key: string; name: string }): AddRow | undefined {
  const record = source.srd.get(itemIdentity(list, option.key));
  const item = record
    ? undefined
    : source.own.filter((o) => option.key === o.key || option.key.startsWith(`${o.key}-`)).sort((a, b) => b.key.length - a.key.length)[0];
  const name = item?.name ?? (record ? magicItemBaseName(record) : option.name);
  const id = `magic/${item ? "homebrew/" : ""}${name}`;
  const found = groups.get(id);
  const group = found ?? { id, type: "magic-item" as const, name, options: [], homebrew: item !== undefined, ...(item && { record: item.record }) };
  groups.set(id, group);
  // The template has the option of a homebrew item with the key of an SRD item too. The character gets the SRD item.
  if (group.options.some((other) => other.list === list && other.key === option.key)) return undefined;
  const weight = item && homebrewWeight(list, option.key, item.record, source.engineWeights);
  group.options.push({
    list,
    key: option.key,
    name: option.name,
    base: baseOf(name, option, record, source.baseNames),
    ...(weight !== undefined && { weight }),
  });
  return found ? undefined : group;
}

/**
 * The rows of the list to add from: the options of the item lists of the template. `magicRecords` are the SRD magic
 * item records, for the name of each engine option; `homebrew` the records of the homebrew magic items. A homebrew
 * option is keyed by the key of its item, or "<key>-<base>"; one that the SRD list has too is the SRD item, in one row. `engineWeights` are the weights of the engine lists
 * (itemWeights), for the weight of the base item of a homebrew option.
 */
export function addRows(
  shape: readonly ShapeList[],
  magicRecords: readonly Rec[],
  homebrew: readonly Rec[],
  engineWeights?: ReadonlyMap<string, number>,
): AddRow[] {
  const options = (list: string) => shape.find((selection) => selection.key === list)?.options ?? [];
  const source: MagicSource = {
    srd: new Map(magicRecords.map((record) => [itemIdentity(magicItemList(record), String(record.key)), record])),
    own: homebrew.map((record) => ({ key: magicItemKey(record), name: magicItemName(record), record })).filter((item) => item.key !== ""),
    baseNames: new Map([...options("weapons"), ...options("armor")].map((option) => [option.key, option.name])),
    engineWeights,
  };
  const rows: AddRow[] = [];
  const groups = new Map<string, AddRow>();
  for (const { type, lists } of ADD_TYPES)
    for (const list of lists)
      for (const option of options(list)) {
        const row =
          type === "magic-item"
            ? addMagicOption(source, groups, list, option)
            : {
                id: itemIdentity(list, option.key),
                type,
                name: option.name,
                options: [{ list, key: option.key, name: option.name, base: "" }],
                homebrew: false,
              };
        if (row) rows.push(row);
      }
  // A magic item with one option is named by its identity, as the other rows.
  for (const row of rows) if (row.options.length === 1) row.id = itemIdentity(row.options[0]!.list, row.options[0]!.key);
  for (const row of rows) row.options.sort((a, b) => a.base.toLowerCase().localeCompare(b.base.toLowerCase()));
  return rows.sort(byName);
}

/** The count of the rows of each type: "Magic items 337". */
export const addCounts = (rows: readonly AddRow[]): Map<AddType, number> => {
  const counts = new Map<AddType, number>();
  for (const row of rows) counts.set(row.type, (counts.get(row.type) ?? 0) + 1);
  return counts;
};

/** The most item rows that a search shows: the list has more than 1,000 items (inventory.md "Add an item"). */
export const SEARCH_LIMIT = 50;

/** The muted line after the rows of a search that the limit cut. */
export const TYPE_MORE = "Type more to see more items.";

/**
 * The rows whose name has the text of the search, all rows for no text, to SEARCH_LIMIT rows. `more` is true when the
 * limit cut the rows. The row of the typed name is not one of these rows.
 */
export function searchAddRows(rows: readonly AddRow[], query: string): { rows: AddRow[]; more: boolean } {
  const text = query.trim().toLocaleLowerCase();
  const found = text === "" ? [...rows] : rows.filter((row) => row.name.toLocaleLowerCase().includes(text));
  return { rows: found.slice(0, SEARCH_LIMIT), more: found.length > SEARCH_LIMIT };
}

/** The quantity that the character has of an option: its row of the Inventory, not a left out one; 0 for none. */
export const haveOption = (items: readonly InventoryItem[], option: Pick<AddOption, "list" | "key">): number =>
  items.find((item) => item.identity === itemIdentity(option.list, option.key) && !item.leftOut)?.quantity ?? 0;

/** The quantity that the character has of the options of a row: "have 2". */
export const haveRow = (items: readonly InventoryItem[], row: AddRow): number => row.options.reduce((sum, option) => sum + haveOption(items, option), 0);

/** The text of the base items of a row with more options: "15 base items". */
export const baseItemsCount = (row: AddRow) => `${row.options.length} base items`;

/** The toast of an add: "Rope, hempen added.", or "Dagger added. The character has 3." when it had the item. */
export const addedToast = (name: string, had: number) => (had > 0 ? `${name} added. The character has ${had + 1}.` : `${name} added.`);

/**
 * Adds one of an item (inventory.md "Add an item"). An item that the character has takes 1 more: a stored item in its
 * stored quantity, an item of a starting equipment pick in its picked facts. A new item is stored with the quantity 1,
 * not equipped. A new armor or shield does not change the worn pair: a worn pair that is not stored is stored first, so
 * that the new item is not the best pair. `had` is the quantity of the Inventory before the add; `built` the build of
 * `entity`.
 */
export function addItem(e: Engine, entity: StrictEntity, built: Built2014, option: Pick<AddOption, "list" | "key">, had: number): StrictEntity {
  const { list, key } = option;
  const next = withCustomIds(e, entity);
  const stored = storedItems(next, list).find((item) => item.key === key);
  // The quantity of the row: of a stored item that a pick also gives, the quantity of the pick.
  if (stored) return setItemQuantity(e, next, itemIdentity(list, key), (had > 0 ? had : stored.quantity) + 1);
  if (had > 0) return setItemQuantity(e, next, itemIdentity(list, key), had + 1);
  const pair = list === "armor" ? wornPair(next, built) : null;
  const added = storeNewItem(e, pair && pair.from !== "stored" ? writeWornPair(e, next, pair) : next, list, key);
  // An item whose pick the user removed comes back as one item: the build gives the quantity of the pick and the stored
  // 1, thus the picked facts lose `removed` and hold the quantity 1, which the row reads first.
  const id = itemIdentity(list, key);
  return itemFacts(added, id).picked?.removed ? changeItemFacts(e, added, id, { picked: { quantity: 1 } }) : added;
}

// The custom item.

/** The fields of the form of a custom item (inventory.md "The custom item"). */
export interface CustomFields {
  name: string;
  type: "gear" | "treasure";
  quantity: number;
  /** The lb of one. */
  weight?: number;
  /** In gp. It never changes the coins. */
  cost?: number;
  notes?: string;
  /** The uses fields (ORC-560): the uses of the item, in its facts. */
  uses?: ItemUses;
  /** The checkbox Consumable; only true is written. */
  consumable?: boolean;
}

/** The problem of a blank name. */
export const NAME_PROBLEM = "Type a name for the item.";

/** The vector of a type. */
const vectorOf = (type: CustomFields["type"]): CustomList => (type === "treasure" ? "custom-treasure" : "custom-equipment");

/** The facts of the fields: an empty part goes. */
const factsOf = (fields: CustomFields) => ({
  weight: fields.weight,
  cost: fields.cost,
  notes: fields.notes?.trim() ? fields.notes : undefined,
  uses: fields.uses,
  consumable: fields.consumable || undefined,
});

/** The fields of a custom item of the Inventory, for the form "Change Shrine water". */
export function customFieldsOf(item: InventoryItem): CustomFields {
  const facts = "custom" in item.view ? item.view.facts : {};
  return {
    name: item.name,
    type: item.type === "treasure" ? "treasure" : "gear",
    quantity: item.quantity,
    weight: facts.weight,
    cost: facts.cost,
    notes: item.notes,
    uses: facts.uses,
    consumable: facts.consumable,
  };
}

/** Adds a custom item with its fields. Gives the entity and the identity of the new item. */
export function addCustom(e: Engine, entity: StrictEntity, fields: CustomFields): { entity: StrictEntity; identity: string } {
  const added = addNamedCustomItem(e, entity, vectorOf(fields.type), fields.name.trim(), fields.quantity);
  const identity = customIdentity(added.id);
  return { entity: changeItemFacts(e, added.entity, identity, factsOf(fields)), identity };
}

/**
 * Changes a custom item by its identity: the name and the quantity in its element, the other fields in its facts. A
 * change of the type moves the element to the other vector. The id and the other keys of the element stay. The uses
 * fields of the form take the place of the uses and Consumable of the facts (ORC-560).
 */
export function changeCustom(e: Engine, entity: StrictEntity, identity: string, fields: CustomFields): StrictEntity {
  const ref = refOf(entity, identity);
  const parts = parseIdentity(identity);
  if (ref === null || !("custom" in ref) || parts === null || !("id" in parts)) return entity;
  const to = vectorOf(fields.type);
  let next = changeCustomItem(e, entity, ref.custom, parts.id, { name: fields.name.trim() });
  next = changeCustomItem(e, next, ref.custom, parts.id, { quantity: fields.quantity });
  next = moveCustomItem(e, next, ref.custom, parts.id, to);
  return changeItemFacts(e, next, identity, factsOf(fields));
}
