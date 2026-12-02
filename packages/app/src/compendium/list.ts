// The filters, the sort and the address of a list (ORC-394, docs/design/compendium.md "A list" and "The filters of a
// list are in its address"), with no React: the list frame and its tests read this module.

import type { CompendiumIndex, CompendiumItem, Source, TypeWord } from "./index.ts";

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
  const values: Record<string, unknown> = {};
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

/** The text of a source in a row: "SRD", or the name of the pack. */
export const sourceName = (source: Source) => (source === "SRD" ? "SRD" : source.pack);

/** The address of the entry of an item. */
export const entryPath = (item: CompendiumItem) =>
  item.source === "SRD"
    ? `/compendium/${item.type}/srd/${encodeURIComponent(item.key)}`
    : `/compendium/${item.type}/pack/${encodeURIComponent(item.source.pack)}/${encodeURIComponent(item.key)}`;

/** The options of the source filter: All sources (""), SRD, Homebrew, and each pack that is on and has an item of the type, in the order of the packs. */
export function sourceOptions(items: readonly CompendiumItem[]): [value: string, label: string][] {
  const packs = [...new Set(items.flatMap((item) => (item.source === "SRD" ? [] : [item.source.pack])))];
  return [["", "All sources"], ["srd", "SRD"], ["homebrew", "Homebrew"], ...packs.map((pack): [string, string] => [`pack:${pack}`, pack])];
}

/** Whether the item agrees with the name box (any case, anywhere in the name) and the source filter (a value of sourceOptions). */
export function matches(item: CompendiumItem, q: string, source: string): boolean {
  if (!item.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
  if (source === "srd") return item.source === "SRD";
  if (source === "homebrew") return item.source !== "SRD";
  if (source.startsWith("pack:")) return item.source !== "SRD" && item.source.pack === source.slice("pack:".length);
  return true;
}

const compare = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

/**
 * The items in the order of the sort. `value` gives the text of the sorted column in a row, as the cell shows it. Rows
 * with the same value are in the order by name, A to Z; rows with the same name keep the order of `items` (the index
 * gives the SRD item first, then the packs in their order).
 */
export function sortItems(items: readonly CompendiumItem[], sort: ListSort, value: (item: CompendiumItem) => string): CompendiumItem[] {
  const direction = sort.reverse ? -1 : 1;
  return [...items].sort((a, b) => direction * compare(value(a), value(b)) || compare(a.name, b.name));
}

/** The text of a column that sorts, for the seven tables: the name, the source, or the name of the class or the race that a character gets for the key. */
export function sortValue(index: CompendiumIndex, column: string): (item: CompendiumItem) => string {
  if (column === "source") return (item) => sourceName(item.source);
  if (column === "class" || column === "race") return (item) => relationName(index, column === "class" ? "classes" : "races", item[column]);
  return (item) => item.name;
}

/** The name of the item that a character gets for the key, or the key when the Compendium has none. Empty with no key. */
const relationName = (index: CompendiumIndex, type: TypeWord, key: string | undefined) => (key === undefined ? "" : (index.itemFor(type, key)?.name ?? key));
