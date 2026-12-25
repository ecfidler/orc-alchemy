// The list to add from and the writes of an add (ORC-559, docs/design/inventory.md "Add an item" and "The custom
// item"), as a pure model and pure changes of a character.
//
// * The rows come from the records that the character builds against, so the homebrew magic items that are on are there
//   too. A magic item has one row for each name, not for each record: "Weapon, +1" is one row with an option for each
//   base item.
// * The weight of one, the cost and the notes of a custom item are in its facts.
import { nameToKey } from "@orc-alchemy/engine/2014/stored";
import { type Content2014, type Entity2014, engine2014 } from "../engine/engine-2014.ts";
import type { ItemFacts, ItemUses } from "./facts.ts";
import type { Rec } from "./homebrew-magic-items.ts";
import { type ItemList, itemIdentity, MAGIC_LISTS } from "./identity.ts";
import type { InventoryItem } from "./inventory.ts";
import { notesToWrite } from "./item-changes.ts";

/** The types of the list to add from. Treasure has no type row: the coins have their own popup. */
export type AddType = "weapon" | "armor" | "magic-item" | "gear";

/** The type rows of the start view, in their order, with the item lists of each. */
export const ADD_TYPES: readonly { type: AddType; heading: string; lists: readonly ItemList[] }[] = [
  { type: "weapon", heading: "Weapons", lists: ["weapons"] },
  { type: "armor", heading: "Armor", lists: ["armor"] },
  { type: "magic-item", heading: "Magic items", lists: MAGIC_LISTS },
  { type: "gear", heading: "Gear", lists: ["equipment"] },
];

/** One option of a row: its list and key, its name, and for a magic item with more options, its base item. */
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

const byName = (a: { name: string }, b: { name: string }) => a.name.toLowerCase().localeCompare(b.name.toLowerCase());

/** The rows of the items of one type that are not magic items: one row for each record. */
const plainRows = (content: Content2014, type: AddType, list: "weapons" | "armor" | "equipment"): AddRow[] =>
  engine2014()
    .recordsOf(content, list)
    .map(({ key, record: { name } }) => ({ id: itemIdentity(list, key), type, name, options: [{ list, key, name, base: "" }], homebrew: false }));

/** The rows of the magic items: one row for each name, with an option for each record of the name. */
function magicRows(content: Content2014, homebrew: ReadonlyMap<string, Rec>): AddRow[] {
  const { layerOf, magicItemFamily, recordsOf, resolveMagicItemWeight } = engine2014();
  const rows = new Map<string, AddRow>();
  for (const { key, record } of recordsOf(content, "magicItems")) {
    const { name, base = record.name } = magicItemFamily(content, record);
    const isHomebrew = layerOf(content, key, "magicItems").layer !== "built-in";
    const id = `magic/${isHomebrew ? `homebrew/${record.list}/` : ""}${name}`;
    // An option of a homebrew weapon or armor has the key of its name, "<item>, <base>".
    const stored = isHomebrew ? (homebrew.get(key) ?? homebrew.get(nameToKey(name))) : undefined;
    const row = rows.get(id) ?? { id, type: "magic-item" as const, name, options: [], homebrew: isHomebrew, ...(stored && { record: stored }) };
    rows.set(id, row);
    // The view of an SRD item has the weight of its record.
    const weight = isHomebrew ? resolveMagicItemWeight(content, record) : undefined;
    row.options.push({ list: record.list, key, name: record.name, base, ...(weight !== undefined && { weight }) });
  }
  return [...rows.values()].map((row) => ({
    ...row,
    // A magic item with one option is named by its identity, as the other rows.
    id: row.options.length === 1 ? itemIdentity(row.options[0]!.list, row.options[0]!.key) : row.id,
    options: row.options.sort((a, b) => a.base.toLowerCase().localeCompare(b.base.toLowerCase())),
  }));
}

/** The rows of the list to add from, by name. `homebrew` are the stored records of the homebrew magic items (homebrewRecords), for the item view. */
export const addRows = (content: Content2014, homebrew: ReadonlyMap<string, Rec>): AddRow[] =>
  [
    ...plainRows(content, "weapon", "weapons"),
    ...plainRows(content, "armor", "armor"),
    ...magicRows(content, homebrew),
    ...plainRows(content, "gear", "equipment"),
  ].sort(byName);

/** The count of the rows of each type: "Magic items 331". */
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

/** The facts of the fields: an empty part goes. */
const factsOf = ({ weight, cost, notes, uses, consumable }: CustomFields): ItemFacts => ({
  weight,
  cost,
  notes: notesToWrite(notes),
  uses,
  consumable: consumable || undefined,
});

const itemOf = ({ name, type, quantity }: CustomFields) => ({ name: name.trim(), type, quantity });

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
export const addCustom = (entity: Entity2014, fields: CustomFields): { entity: Entity2014; identity: string } =>
  engine2014().addCustomItem(entity, itemOf(fields), factsOf(fields));

/** Changes a custom item by its identity: all its fields take the place of the ones that it has. */
export const changeCustom = (entity: Entity2014, identity: string, fields: CustomFields): Entity2014 =>
  engine2014().changeCustomItem(entity, identity, itemOf(fields), factsOf(fields));
