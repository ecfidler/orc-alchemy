// The conversion between the EDN AST and the stored form (stored.ts, which
// has the table of the two forms).
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation").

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

import {
  asCompositeMap,
  asSet,
  compositeEntries,
  identityOf,
  intKey,
  isStoredMap,
  isStoredSet,
  isTaggedScalar,
  LIST,
  listItems,
  type StoredMap,
  type StoredValue,
  setItems,
  storedText,
  textOf,
} from "./stored.ts";

/** A map literal or a set literal that holds the same key twice. EDN does not allow it, and an object cannot hold it. */
export class DuplicateKeyError extends Error {
  constructor(where: "Map" | "Set", key: EdnValue) {
    super(`${where} literal contains duplicate key: ${printEdn(key)}`);
    this.name = "DuplicateKeyError";
  }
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
