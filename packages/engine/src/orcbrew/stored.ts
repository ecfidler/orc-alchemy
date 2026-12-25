// The stored form of 2014 homebrew: verbose Transit-JSON, as the app keeps
// packs at rest, and the conversion between it and the EDN AST.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation").
//
//   EDN                    stored
//   :a/b                   "~:a/b", as a value and as a map key
//   "~x", "^x", "`x"       "~~x", "~^x", "~`x"
//   #{...}, (...)          {"~#set": [...]}, {"~#list": [...]}
//   {3 x}, {1.5 x}         {"~i3": x}, {"~d1.5": x}
//   {nil x}, {true x}      {"~_": x}, {"~?t": x}
//   {[1] x}                {"~#cmap": [[1], x]}
//   sym, \a                "~$sym", "~ca"
//   #inst "...", #uuid     "~t...", "~u..."
//   #other x               {"~#other": x}

import {
  type EdnMap,
  type EdnMapEntry,
  type EdnTagged,
  type EdnValue,
  ednChar,
  ednKeyword,
  ednList,
  ednMap,
  ednSet,
  ednSymbol,
  ednTagged,
  ednVector,
  keywordString,
  printEdn,
  symbolString,
} from "../edn/index.ts";

/** A value in the stored form. */
export type StoredValue = null | boolean | number | string | StoredValue[] | StoredMap;

/** A stored map, or a tagged value such as a set: an object with one "~#" key. */
export interface StoredMap {
  [key: string]: StoredValue;
}

/** One pack: its content types, such as "~:orcpub.dnd.e5/spells", each with its items by key. */
export type StoredPlugin = StoredMap;

/** The loaded homebrew: each pack by its name. */
export type Homebrew = Record<string, StoredPlugin>;

const SET = "~#set";
const LIST = "~#list";
const COMPOSITE_MAP = "~#cmap";

/** A map literal or a set literal that holds the same key twice. EDN does not allow it, and an object cannot hold it. */
export class DuplicateKeyError extends Error {
  constructor(where: "Map" | "Set", key: EdnValue) {
    super(`${where} literal contains duplicate key: ${printEdn(key)}`);
    this.name = "DuplicateKeyError";
  }
}

/** A keyword name as stored: "orcpub.dnd.e5/races" gives "~:orcpub.dnd.e5/races". */
export const tag = (name: string): string => `~:${name}`;

/** The name of a stored keyword, without its "~:": the reverse of tag. "" for no value. */
export const untag = (value: unknown): string => String(value ?? "").replace(/^~:/, "");

/** True for a stored keyword. */
export const isStoredKeyword = (value: unknown): value is string => typeof value === "string" && value.startsWith("~:");

const isTaggedScalar = (stored: string): boolean => /^~[^~^`]/.test(stored);

/** True for a stored string that is EDN text, and not a keyword, a symbol or another tagged scalar. */
export const isStoredText = (value: unknown): value is string => typeof value === "string" && !isTaggedScalar(value);

/** The text of a stored string, without its escape. */
export const textOf = (stored: string): string => (/^~[~^`]/.test(stored) ? stored.slice(1) : stored);

/** A text as stored: one that starts with "~", "^" or "`" gets a "~" before it. */
export const storedText = (text: string): string => (/^[~^`]/.test(text) ? `~${text}` : text);

/** An integer map key as stored: 3 gives "~i3". */
export const intKey = (n: number): string => `~i${n}`;

/** The integer of a stored map key: the reverse of intKey. */
export const intKeyValue = (key: string): number => Number(key.replace(/^~i/, ""));

/** A set as stored. */
export const asSet = (items: StoredValue[]): StoredMap => ({ [SET]: items });

/** A map with composite keys as stored, from its keys and values, one after the other. */
export const asCompositeMap = (flat: StoredValue[]): StoredMap => ({ [COMPOSITE_MAP]: flat });

/** True for no value, nil and false: what Clojure reads as false. */
export const isNothing = (value: unknown): value is undefined | null | false => value === undefined || value === null || value === false;

function taggedKey(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  for (const key in value) return key.startsWith("~#") ? key : undefined;
  return undefined;
}

/** True for a stored map with keys that an object can hold. False for a set, a list, a tagged value and a map with composite keys. */
export const isStoredMap = (value: unknown): value is StoredMap =>
  typeof value === "object" && value !== null && !Array.isArray(value) && taggedKey(value) === undefined;

function itemsUnder(value: unknown, key: string): StoredValue[] | undefined {
  if (taggedKey(value) !== key) return undefined;
  const items = (value as StoredMap)[key];
  return Array.isArray(items) ? items : undefined;
}

/** True for a stored set. */
export const isStoredSet = (value: unknown): value is StoredMap => itemsUnder(value, SET) !== undefined;

/** The items of a stored set, or [] for another value. */
export const setItems = (value: unknown): StoredValue[] => itemsUnder(value, SET) ?? [];

/** The items of a stored list, or undefined for another value. */
export const listItems = (value: unknown): StoredValue[] | undefined => itemsUnder(value, LIST);

/** The items of a set, or of a vector in its place, or undefined for another value. */
export const collectionItems = (value: unknown): StoredValue[] | undefined => (Array.isArray(value) ? value : itemsUnder(value, SET));

/** The items of a vector, a set or a list, or undefined for another value. */
export const anyItems = (value: unknown): StoredValue[] | undefined => collectionItems(value) ?? listItems(value);

/** The keys and values, one after the other, of a stored map with composite keys, or undefined for another value. */
export const compositeEntries = (value: unknown): StoredValue[] | undefined => itemsUnder(value, COMPOSITE_MAP);

/** The value at a path of stored keys, or undefined when a step is not a map or has no such key. */
export function valueAt(value: StoredValue | undefined, path: readonly string[]): StoredValue | undefined {
  let current = value;
  for (const key of path) {
    if (!isStoredMap(current)) return undefined;
    current = current[key];
  }
  return current;
}

/** The map with the value set at a path of stored keys. Each step of the path must be a map. */
export function withValueAt(map: StoredMap, path: readonly string[], value: StoredValue): StoredMap {
  const [key, ...rest] = path;
  if (key === undefined) return map;
  if (rest.length === 0) return { ...map, [key]: value };
  return { ...map, [key]: withValueAt(map[key] as StoredMap, rest, value) };
}

// EDN to stored.

function integerText(value: bigint): string {
  return `~i${value}`;
}

const isSafe = (value: bigint) => value >= BigInt(Number.MIN_SAFE_INTEGER) && value <= BigInt(Number.MAX_SAFE_INTEGER);

/** The Transit text of an EDN instant, in UTC with milliseconds. A text that is not a date stays as it is. */
function instantText(text: string): string {
  // JavaScript reads a time with no offset as local time, and EDN reads it as UTC.
  const date = new Date(/T[\d:.]+$/.test(text) ? `${text}Z` : text);
  return `~t${Number.isNaN(date.getTime()) ? text : date.toISOString()}`;
}

function taggedToStored({ tag: name, value }: EdnTagged): StoredValue {
  if (typeof value === "string") {
    if (name === "inst") return instantText(value);
    if (name === "uuid") return `~u${value}`;
  }
  return { [`~#${name}`]: ednToStored(value) };
}

/** The stored map key of an EDN value, or undefined for a composite one. */
function keyToStored(key: EdnValue): string | undefined {
  if (key === null) return "~_";
  if (typeof key === "boolean") return key ? "~?t" : "~?f";
  if (typeof key === "number") return Number.isInteger(key) ? intKey(key) : `~d${key}`;
  const stored = ednToStored(key);
  return typeof stored === "number" ? intKey(stored) : typeof stored === "string" ? stored : undefined;
}

function mapToStored({ entries }: EdnMap): StoredValue {
  const keys = entries.map(([key]) => keyToStored(key));
  const composite = keys.includes(undefined);
  const seen = new Set<string>();
  entries.forEach(([key], i) => {
    const identity = keys[i] ?? identityOf(ednToStored(key));
    if (seen.has(identity)) throw new DuplicateKeyError("Map", key);
    seen.add(identity);
  });
  if (composite) return asCompositeMap(entries.flatMap(([key, value]) => [ednToStored(key), ednToStored(value)]));
  return Object.fromEntries(entries.map(([, value], i) => [keys[i], ednToStored(value)]));
}

function setToStored(items: readonly EdnValue[]): StoredValue {
  const stored = items.map(ednToStored);
  const seen = new Set<string>();
  stored.forEach((item, i) => {
    const identity = identityOf(item);
    if (seen.has(identity)) throw new DuplicateKeyError("Set", items[i] ?? null);
    seen.add(identity);
  });
  return asSet(stored);
}

/**
 * An EDN value in the stored form. The reverse is storedToEdn, and the two
 * together keep each value, with the difference between a vector and a list.
 * The order of map entries stays, except for keys that are strings of
 * digits: a JavaScript object puts those first. A bigint that a number can
 * hold becomes a number, as the 2014 engine reads it. Throws a
 * DuplicateKeyError for a map or a set that holds a key twice.
 */
export function ednToStored(value: EdnValue): StoredValue {
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") return storedText(value);
  if (typeof value === "bigint") return isSafe(value) ? Number(value) : integerText(value);
  switch (value.kind) {
    case "keyword":
      return `~${keywordString(value)}`;
    case "symbol":
      return `~$${symbolString(value)}`;
    case "char":
      return `~c${value.value}`;
    case "vector":
      return value.items.map(ednToStored);
    case "list":
      return { [LIST]: value.items.map(ednToStored) };
    case "set":
      return setToStored(value.items);
    case "map":
      return mapToStored(value);
    case "tagged":
      return taggedToStored(value);
  }
}

// Stored to EDN.

function integerOf(text: string): number | bigint {
  const n = BigInt(text);
  return isSafe(n) ? Number(n) : n;
}

function scalarToEdn(stored: string): EdnValue {
  if (!isTaggedScalar(stored)) return textOf(stored);
  const rest = stored.slice(2);
  switch (stored[1]) {
    case ":":
      return ednKeyword(rest);
    case "$":
      return ednSymbol(rest);
    case "c":
      return ednChar(rest);
    case "i":
    case "n":
      // The compiled engine writes a decimal map key as "~i1.5".
      return /^-?\d+$/.test(rest) ? integerOf(rest) : Number(rest);
    case "d":
    case "f":
      return Number(rest);
    case "_":
      return null;
    case "?":
      return rest === "t";
    case "t":
      return ednTagged("inst", rest);
    case "m":
      return ednTagged("inst", new Date(Number(rest)).toISOString());
    case "u":
      return ednTagged("uuid", rest);
    default:
      return stored;
  }
}

/** A stored value as EDN, for the EDN printer: the reverse of ednToStored. */
export function storedToEdn(value: StoredValue): EdnValue {
  if (typeof value === "string") return scalarToEdn(value);
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return ednVector(value.map(storedToEdn));
  if (isStoredMap(value)) return ednMap(Object.entries(value).map(([key, item]) => [scalarToEdn(key), storedToEdn(item)] as const));
  if (isStoredSet(value)) return ednSet(setItems(value).map(storedToEdn));
  const list = listItems(value);
  if (list !== undefined) return ednList(list.map(storedToEdn));
  const flat = compositeEntries(value);
  if (flat !== undefined) {
    const entries: EdnMapEntry[] = [];
    for (let i = 0; i + 1 < flat.length; i += 2) entries.push([storedToEdn(flat[i] ?? null), storedToEdn(flat[i + 1] ?? null)]);
    return ednMap(entries);
  }
  const [key = "", inner = null] = Object.entries(value as StoredMap)[0] ?? [];
  return ednTagged(key.slice(2), storedToEdn(inner));
}

/**
 * A text that is the same for two stored values that are equal in EDN: the
 * order of map entries and of set items does not count, and a list equals a
 * vector with the same items.
 */
export function identityOf(value: StoredValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  const items: StoredValue[] | undefined = Array.isArray(value) ? value : listItems(value);
  if (items !== undefined) return `[${items.map(identityOf).join()}]`;
  if (isStoredSet(value)) return `#{${setItems(value).map(identityOf).sort().join()}}`;
  const entries = Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}:${identityOf(item)}`);
  return `{${entries.sort().join()}}`;
}

/** The items without those that are equal in EDN to a later one, in the order of the first ones. */
export const uniqueItems = (items: readonly StoredValue[]): StoredValue[] => [...new Map(items.map((item) => [identityOf(item), item])).values()];
