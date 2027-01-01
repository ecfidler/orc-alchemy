// The filters, the sort and the address of a list (ORC-394, docs/design/compendium.md "A list" and "The filters of a
// list are in its address"), with no React: the list frame and its tests read this module.

import type { StoredMap } from "../engine/engine-2014.ts";
import { type CompendiumIndex, type CompendiumItem, type CompendiumType, isPack, type Source, TYPES } from "./index.ts";

/**
 * One part of the query string of a list, such as `q`. A list reads each part that it knows and ignores the others.
 * A value that `read` does not know is the default. A part whose text is the text of its default is not in the address.
 */
export interface AddressPart<T> {
  default: T;
  /** The value of the text of the part, or undefined for a text that the list does not know. */
  read(text: string): T | undefined;
  write(value: T): string;
}

/** The parts of a list by their names in the query string. */
// biome-ignore lint/suspicious/noExplicitAny: a part of any value type; the values come out typed through AddressValues.
export type AddressParts = Record<string, AddressPart<any>>;

/** The value of each part. */
export type AddressValues<P extends AddressParts> = { [K in keyof P]: P[K]["default"] };

/** The values of the parts in the query string. */
export function readAddress<P extends AddressParts>(parts: P, params: URLSearchParams): AddressValues<P> {
  const values: StoredMap = {};
  for (const [name, part] of Object.entries(parts)) {
    const text = params.get(name);
    values[name] = (text === null ? undefined : part.read(text)) ?? part.default;
  }
  return values as AddressValues<P>;
}

/** The query string with the changed parts. A part at its default goes out of it; a part that the list does not name stays. */
export function writeAddress<P extends AddressParts>(parts: P, params: URLSearchParams, change: Partial<AddressValues<P>>): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [name, value] of Object.entries(change)) {
    const part = parts[name];
    if (part === undefined) continue;
    const text = part.write(value);
    if (text === part.write(part.default)) next.delete(name);
    else next.set(name, text);
  }
  return next;
}

/** A part of free text, such as `q`. Its default is "". */
export const textPart: AddressPart<string> = { default: "", read: (text) => text, write: (value) => value };

/** A part with one value of a list of words, such as `source`. Its default is "". */
export const wordPart = (words: readonly string[]): AddressPart<string> => ({
  default: "",
  read: (text) => (words.includes(text) ? text : undefined),
  write: (value) => value,
});

/**
 * A part with some values of a list of words, with commas, such as `level=0,3`. The default is none. A word that the
 * list does not know is ignored, and a text with no known word is the default. The address has the words in the order
 * of `words`, so the same filters give the same address.
 */
export const wordsPart = (words: readonly string[]): AddressPart<readonly string[]> => ({
  default: [],
  read: (text) => {
    const known = text.split(",").filter((word) => words.includes(word));
    return known.length === 0 ? undefined : known;
  },
  write: (values) => words.filter((word) => values.includes(word)).join(","),
});

/** The order of a table: a column word, and whether the order is reversed. */
export interface ListSort {
  column: string;
  reverse: boolean;
}

/** The `sort` part: a column word of the list, with "-" before it for the reverse order. The default is A to Z by `first`. */
export const sortPart = (columns: readonly string[], first = "name"): AddressPart<ListSort> => ({
  default: { column: first, reverse: false },
  read(text) {
    const reverse = text.startsWith("-");
    const column = reverse ? text.slice(1) : text;
    return columns.includes(column) ? { column, reverse } : undefined;
  },
  write: ({ column, reverse }) => `${reverse ? "-" : ""}${column}`,
});

/**
 * The sort by the first order of a list that is not the order by name, such as the weapons. No heading shows it, and it
 * is not in the address.
 */
export const FIRST_ORDER = "first";

/** The sort of a list as the table part has it. */
export const tableSort = ({ column, reverse }: ListSort) => ({ column, direction: reverse ? ("descending" as const) : ("ascending" as const) });

/** A count with its word, such as "1 race" or "4 subraces". */
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * The text of a source in a row: "SRD", "Homebrew" for a homebrew magic item, or the name of the pack: its display name,
 * or its stored name when it has none (ORC-412).
 */
export const sourceName = (source: Source) => (isPack(source) ? (source.name ?? source.pack) : source);

/** The address of the entry of an item. */
export const entryPath = (item: Pick<CompendiumItem, "type" | "source" | "key">) => {
  const { source } = item;
  const from = isPack(source) ? `pack/${encodeURIComponent(source.pack)}` : source === "SRD" ? "srd" : "homebrew";
  return `/compendium/${item.type}/${from}/${encodeURIComponent(item.key)}`;
};

/**
 * The key of an item in a table. One pack can hold two items of a type whose names give one engine key, so the two have
 * one entry address: the stored key of the pack keeps them apart.
 */
export const itemId = (item: CompendiumItem) => `${entryPath(item)} ${item.packKey ?? ""}`;

/**
 * The options of the source filter: All sources (""), SRD, Homebrew, and each pack that is on and has an item of the type,
 * in the order of the packs. Homebrew shows the items of all packs and the homebrew magic items.
 */
export function sourceOptions(items: readonly CompendiumItem[]): [value: string, label: string][] {
  const packs = new Map(items.flatMap((item) => (isPack(item.source) ? [[item.source.pack, sourceName(item.source)]] : [])));
  return [["", "All sources"], ["srd", "SRD"], ["homebrew", "Homebrew"], ...[...packs].map(([pack, name]): [string, string] => [`pack:${pack}`, name])];
}

/** Whether the item agrees with the name box (any case, anywhere in the name) and the source filter (a value of sourceOptions). */
export function matches(item: CompendiumItem, q: string, source: string): boolean {
  if (!item.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
  if (source === "srd") return item.source === "SRD";
  if (source === "homebrew") return item.source !== "SRD";
  if (source.startsWith("pack:")) return isPack(item.source) && item.source.pack === source.slice("pack:".length);
  return true;
}

/**
 * The search of the first page (ORC-411): the items of each type whose name has the text, in any case, anywhere in the
 * name. The types are in the order of TYPES, and a type with no such item is left out. In a type, the names that start
 * with the text come first, and then the order is the order of the names.
 */
export function searchNames(index: CompendiumIndex, q: string): { type: CompendiumType; items: CompendiumItem[] }[] {
  const text = q.trim().toLowerCase();
  if (text === "") return [];
  const starts = (item: CompendiumItem) => (item.name.toLowerCase().startsWith(text) ? "0" : "1");
  return TYPES.flatMap((type) => {
    const found = index.items(type.word).filter((item) => matches(item, q, ""));
    return found.length === 0 ? [] : [{ type, items: sortItems(found, { column: "name", reverse: false }, starts) }];
  });
}

const compare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

/** The text or the number of the sorted column in a row. A row with no value, undefined, is last in the two orders. */
type SortValue = (item: CompendiumItem) => string | number | undefined;

/**
 * The items in the order of the sort. Rows with the same value are in the order by name, A to Z; rows with the same name
 * keep the order of `items` (the index gives the SRD item first, then the packs in their order).
 */
export function sortItems(items: readonly CompendiumItem[], sort: ListSort, value: SortValue): CompendiumItem[] {
  const direction = sort.reverse ? -1 : 1;
  const inOrder = (a: string | number | undefined, b: string | number | undefined) => {
    if (a === undefined || b === undefined) return Number(a === undefined) - Number(b === undefined);
    return direction * (typeof a === "number" && typeof b === "number" ? a - b : compare(String(a), String(b)));
  };
  return [...items].sort((a, b) => inOrder(value(a), value(b)) || compare(a.name, b.name));
}

/** The value of a column that sorts, for the tables of TypeTable: the name, the source, the challenge rating, or the place in the first order. */
export function sortValue(column: string): SortValue {
  if (column === "cr") return ({ challenge }) => challenge;
  if (column === "source") return (item) => sourceName(item.source);
  if (column === FIRST_ORDER) return (item) => String(item.order ?? "");
  return (item) => item.name;
}

/**
 * The families of a list (ORC-404): the races list shows each subrace under its race. `isChild` says whether an item
 * is a child, and `parentOf` gives the parent of a child, or undefined when the list does not have it.
 */
export interface Families {
  isChild(item: CompendiumItem): boolean;
  parentOf(child: CompendiumItem): CompendiumItem | undefined;
}

/**
 * The rows of a list of families: the items that agree with the filters, and the parent of each child that agrees, so
 * that a child is never away from its parent. The rows keep the order of `items`.
 */
export function withParents(items: readonly CompendiumItem[], agreed: readonly CompendiumItem[], families: Families): CompendiumItem[] {
  const shown = new Set(agreed);
  for (const item of agreed) {
    const parent = families.isChild(item) ? families.parentOf(item) : undefined;
    if (parent !== undefined) shown.add(parent);
  }
  return items.filter((item) => shown.has(item));
}

/**
 * The rows of a list of families in the order of the sort: the parents as sortItems orders them, and under each parent
 * its children by name, A to Z. A child whose parent is not in the rows comes after all families, by name.
 */
export function sortFamilies(rows: readonly CompendiumItem[], sort: ListSort, value: SortValue, families: Families): CompendiumItem[] {
  const children = new Map<CompendiumItem | undefined, CompendiumItem[]>();
  for (const row of rows.filter(families.isChild)) {
    const parent = families.parentOf(row);
    const under = parent !== undefined && rows.includes(parent) ? parent : undefined;
    children.set(under, [...(children.get(under) ?? []), row]);
  }
  const byName = (items: CompendiumItem[] = []) => sortItems(items, { column: "name", reverse: false }, (item) => item.name);
  const parents = sortItems(
    rows.filter((row) => !families.isChild(row)),
    sort,
    value,
  );
  return [...parents.flatMap((parent) => [parent, ...byName(children.get(parent))]), ...byName(children.get(undefined))];
}
