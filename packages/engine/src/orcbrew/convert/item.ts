// One item of a stored 2014 pack for the converter: its values, and the
// issues of the values that it cannot read.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation").

import { ABILITY_KEYS, SKILL_KEYS } from "../../format/schema.ts";
import type { Ability2014, Skill2014 } from "../../rules2014/constants.ts";
import { CONTENT_TYPES, type ContentType, type MAGIC_ITEMS, unqualify } from "../content.ts";
import { plainPath, type StoredPath } from "../display.ts";
import type { ReferenceIssue, ReferenceKind } from "../references.ts";
import { isNothing, isStoredKeyword, isStoredMap, isStoredText, type StoredMap, type StoredValue, textOf, untag, valueAt } from "../stored.ts";

/**
 * A value that the converter left out, an item that another one replaces, or
 * a key that no content has. `reference` is the key that is wrong, when there
 * is one.
 */
export interface ConvertIssue extends Omit<ReferenceIssue, "contentType" | "kind" | "reference"> {
  contentType: ContentType | typeof MAGIC_ITEMS;
  kind: ReferenceKind | "unreadable" | "duplicate-key";
  reference?: string;
}

/** A stored item, with its place and the list for its issues. */
export interface StoredItem {
  pack: string;
  /** The name of the pack. `pack` is its id, which is another one when two packs have the same name. */
  packName: string;
  type: ContentType | typeof MAGIC_ITEMS;
  /** The key of the item in the map of its pack, without the "~:". */
  storedKey: string;
  /** The option key of the item, which is the key of its record. */
  key: string;
  name: string;
  data: StoredMap;
  issues: ConvertIssue[];
}

/** An enabled item of a pack. */
export interface PackItem extends StoredItem {
  type: ContentType;
}

/** Records an issue of the item. The message is the end of a sentence that names the item. */
export function report(
  item: Omit<StoredItem, "data" | "key">,
  path: StoredPath,
  message: string,
  more: { kind?: ConvertIssue["kind"]; reference?: string } = {},
): void {
  const one = CONTENT_TYPES.find(({ type }) => type === item.type)?.one ?? "magic item";
  item.issues.push({
    pack: item.pack,
    contentType: item.type,
    key: item.storedKey,
    name: item.name,
    path: plainPath(path) as (string | number)[],
    ...(more.reference === undefined ? {} : { reference: more.reference }),
    kind: more.kind ?? "unreadable",
    message: `The ${one} "${item.name}" of ${item.pack} ${message}`,
  });
}

/** The value at the path when `read` can read it. No value, nil and false give undefined, and another value gives an issue too. */
export function readAt<T>(item: StoredItem, path: readonly string[], what: string, read: (value: StoredValue) => T | undefined): T | undefined {
  const value = valueAt(item.data, path);
  return isNothing(value) ? undefined : readValue(item, path, value, what, read);
}

/** The value when `read` can read it, else undefined and an issue. */
export function readValue<T>(item: StoredItem, path: StoredPath, value: StoredValue, what: string, read: (value: StoredValue) => T | undefined): T | undefined {
  const result = read(value);
  if (result === undefined) report(item, path, `has a value that is not ${what}, and the engine leaves it out`);
  return result;
}

/** A text that is not blank, or undefined. */
export function asText(value: StoredValue | undefined): string | undefined {
  if (!isStoredText(value)) return undefined;
  const text = textOf(value);
  return text.trim() === "" ? undefined : text;
}

export const asInt = (value: StoredValue | undefined): number | undefined => (Number.isSafeInteger(value) ? (value as number) : undefined);

/** A reader of integers from `min` to `max`. */
export const intFrom =
  (min: number, max = Number.MAX_SAFE_INTEGER) =>
  (value: StoredValue): number | undefined => {
    const int = asInt(value);
    return int !== undefined && int >= min && int <= max ? int : undefined;
  };

/** The name of a keyword, or of a text in its place, without its namespace. */
export function asKey(value: StoredValue | undefined): string | undefined {
  if (!isStoredKeyword(value) && asText(value) === undefined) return undefined;
  const key = unqualify(untag(value));
  return /^[^\s:]+$/.test(key) ? key : undefined;
}

/** A reader of a key that is one of the keys. */
export function oneOf<T extends string>(keys: readonly T[]) {
  const known = new Set<string>(keys);
  return (value: StoredValue | undefined): T | undefined => {
    const key = asKey(value);
    return key !== undefined && known.has(key) ? (key as T) : undefined;
  };
}

/** An ability key, with or without its namespace. */
export const asAbility: (value: StoredValue | undefined) => Ability2014 | undefined = oneOf(ABILITY_KEYS);
export const asSkill: (value: StoredValue | undefined) => Skill2014 | undefined = oneOf(SKILL_KEYS);

/** The value when it is a stored map. */
export const asMap = (value: StoredValue): StoredMap | undefined => (isStoredMap(value) ? value : undefined);

/** The map at a path, or an empty map. Another value gives an issue. */
export const mapAt = (item: StoredItem, path: readonly string[]): StoredMap => readAt(item, path, "a map", asMap) ?? {};

/** The maps of the vector at a path, each with its path. Another value gives an issue. */
export function mapsAt(item: StoredItem, path: readonly string[]): { value: StoredMap; path: StoredPath }[] {
  const list = readAt(item, path, "a list", (value) => (Array.isArray(value) ? value : undefined)) ?? [];
  return list.flatMap((entry, i) => {
    const place = [...path, i];
    const value = entry === null ? undefined : readValue(item, place, entry, "a map", asMap);
    return value === undefined ? [] : [{ value, path: place }];
  });
}

/** How many a choice of a pack asks for: 1 when the pack does not say it. */
export const countAt = (item: PackItem, path: readonly string[]): number => readAt(item, [...path, "~:choose"], "a number to choose", intFrom(0)) ?? 1;

/**
 * The keys of the map at a path, read with `read`. With "on", only those with
 * a value that is not false or nil. The old engine reads the keys of some maps
 * without a look at their values.
 */
export function keysAt<T>(item: PackItem, path: readonly string[], which: "on" | "all", what: string, read: (key: StoredValue) => T | undefined): T[] {
  const entries = Object.entries(mapAt(item, path)).filter(([, value]) => which === "all" || !isNothing(value));
  return entries.flatMap(([key]) => {
    const result = readValue(item, [...path, key], key, what, read);
    return result === undefined ? [] : [result];
  });
}

/** `{ [field]: value }`, or nothing for undefined and for an empty list. */
export function given<K extends string, T>(field: K, value: T | undefined): { [P in K]?: T } {
  return value === undefined || (Array.isArray(value) && value.length === 0) ? {} : ({ [field]: value } as { [P in K]?: T });
}
