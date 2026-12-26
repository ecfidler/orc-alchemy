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
export const LIST = "~#list";
const COMPOSITE_MAP = "~#cmap";

/** A keyword name as stored: "orcpub.dnd.e5/races" gives "~:orcpub.dnd.e5/races". */
export const tag = (name: string): string => `~:${name}`;

/** The name of a stored keyword, without its "~:": the reverse of tag. "" for no value. */
export const untag = (value: unknown): string => String(value ?? "").replace(/^~:/, "");

/** The key of a race or subrace with an ability score choice: `{:points 3 :each 2 :from #{:str :dex}}`. No form writes it. */
export const ABILITY_CHOICE = tag("orc-alchemy.content/ability-choice");

/** True for a stored keyword. */
export const isStoredKeyword = (value: unknown): value is string => typeof value === "string" && value.startsWith("~:");

/** True for a stored string that is a keyword, a symbol or another tagged scalar. */
export const isTaggedScalar = (stored: string): boolean => /^~[^~^`]/.test(stored);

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
