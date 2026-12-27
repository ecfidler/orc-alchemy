// The readers for the parts of a strict entity of the old engine: verbose
// Transit-JSON, from a file of the old app or from the EDN of its server.

import { unqualify } from "./content.ts";
import { anyItems, isStoredKeyword, isStoredMap, type StoredMap, type StoredValue, textOf, untag } from "./stored.ts";

/** The key of a keyword without its tag and its namespace: "~:orcpub.dnd.e5.character/str" gives "str". */
export const bareKey = (keyword: string): string => unqualify(untag(keyword));

/** R10: the old server puts the id of its database on each map. */
const isIdKey = (key: string): boolean => untag(key) === "db/id";

/** The entries of a map, without its database id. */
export const entriesOf = (map: StoredMap): [string, StoredValue][] => Object.entries(map).filter(([key]) => !isIdKey(key));

/** R7: the values of a map by their bare keys, because an old record has no namespaces. */
export const partsOf = (map: StoredMap): StoredMap => Object.fromEntries(entriesOf(map).map(([key, value]) => [bareKey(key), value]));

/** The integer, at most the largest one that a file keeps exactly. */
export const safeInteger = (value: number): number => Math.min(Math.max(Math.trunc(value), Number.MIN_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);

/** The integer of a number or of a text, or undefined. */
export function readInteger(value: unknown): number | undefined {
  if (typeof value === "number" && !Number.isNaN(value)) return safeInteger(value);
  return typeof value === "string" && /^-?\d+$/.test(value.trim()) ? safeInteger(Number(value)) : undefined;
}

/** R6: a quantity can be a text. As in the old app, a text that is blank or not a number is 0. No quantity is 1. */
export function readQuantity(value: unknown): number {
  const count = readInteger(value);
  if (count !== undefined && count >= 0) return count;
  return typeof value === "string" ? 0 : 1;
}

/** The key of a keyword, or undefined for another value. */
export const readKey = (value: unknown): string | undefined => (isStoredKeyword(value) ? bareKey(value) || undefined : undefined);

/** A map key as plain text. An integer key gives its digits. */
const plainMapKey = (key: string, nameOf: (keyword: string) => string): string =>
  key.startsWith("~:") ? nameOf(key) : /^~i-?\d+$/.test(key) ? key.slice(2) : textOf(key);

/** A stored value as plain JSON, with no Transit tags and no database ids. `nameOf` gives the text of a keyword. */
export function untaggedValue(value: StoredValue, nameOf: (keyword: string) => string = untag): unknown {
  if (typeof value === "string") return isStoredKeyword(value) ? nameOf(value) : textOf(value);
  const items = anyItems(value);
  if (items) return items.map((item) => untaggedValue(item, nameOf));
  if (!isStoredMap(value)) return value;
  return Object.fromEntries(entriesOf(value).map(([key, part]) => [plainMapKey(key, nameOf), untaggedValue(part, nameOf)]));
}

/** True for null, a text of 0 letters, and a collection with no items. */
export function isEmptyValue(value: StoredValue): boolean {
  if (value === null || value === "") return true;
  const items = anyItems(value);
  if (items) return items.length === 0;
  return isStoredMap(value) && entriesOf(value).length === 0;
}
