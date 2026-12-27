// The checks from which the validators of the homebrew records are made: a
// small port of the parts of clojure.spec that the specs of the old engine
// use. Spec: docs/design/2014-engine.md ("Legacy DMV character and
// magic-item import/export").

import {
  compositeEntries,
  isStoredKeyword,
  isStoredMap,
  isStoredSet,
  isStoredText,
  listItems,
  type StoredMap,
  type StoredValue,
  setItems,
  tag,
  textOf,
  untag,
} from "./stored.ts";

/** The place of a field in a record: keys without the "~:", and the indexes of lists. */
export type FieldPath = (string | number)[];

/** A field that a record needs and does not have, or that has a wrong value. */
export interface FieldProblem {
  path: FieldPath;
  /**
   * "missing" for a required field that is absent, or a blank text, as a form sends an empty field. "invalid" for another
   * wrong value. "duplicate" for an option of a selection whose name gives the same key as the name of another one.
   */
  reason: "missing" | "invalid" | "duplicate";
}

/** The problems of a value at a place. */
export type Check = (value: StoredValue, at: FieldPath) => FieldProblem[];

/** True for a text that is empty or has only spaces. */
export const isBlankText = (value: unknown): boolean => isStoredText(value) && textOf(value).trim() === "";

const wrong = (value: StoredValue, path: FieldPath): FieldProblem[] => [{ path, reason: isBlankText(value) ? "missing" : "invalid" }];

/** A check from a test of the value. */
export const isA =
  (test: (value: StoredValue) => boolean): Check =>
  (value, at) =>
    test(value) ? [] : wrong(value, at);

/** The old engine does not accept a line break in a name. */
const startsWithLetter = (text: string) => /^[a-zA-Z].*$/.test(text);

/** A keyword name without its namespace. */
const localName = (keyword: string) => untag(keyword).replace(/^[^/]*\/(?=.)/, "");

/** An integer that a number cannot hold is stored as "~i" text. */
const isInt = (value: StoredValue) => Number.isInteger(value) || (typeof value === "string" && /^~i-?\d+$/.test(value));

export const text = isA(isStoredText);
export const flag = isA((value) => typeof value === "boolean");
export const keyword = isA(isStoredKeyword);
export const int = isA(isInt);
export const intBetween = (min: number, max: number) => isA((value) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max);
export const natural = isA((value) => isInt(value) && !String(value).replace("~i", "").startsWith("-"));
export const nameText = isA((value) => isStoredText(value) && startsWithLetter(textOf(value)));
export const keyKeyword = isA((value) => isStoredKeyword(value) && startsWithLetter(localName(value)));
export const sequence = isA((value) => Array.isArray(value) || listItems(value) !== undefined);

/** The entries of a map, or undefined for another value. A composite key is no field, so its entry does not count. */
function entriesOf(value: StoredValue): StoredMap | undefined {
  if (isStoredMap(value)) return value;
  return compositeEntries(value) && {};
}

/** The items of a collection, as Clojure sees it: a map gives its entries. */
function collectionOf(value: StoredValue): readonly StoredValue[] | undefined {
  if (Array.isArray(value)) return value;
  if (isStoredSet(value)) return setItems(value);
  const entries = entriesOf(value);
  return listItems(value) ?? (entries && Object.entries(entries));
}

/** A collection whose items each pass the check. */
export const each =
  (check: Check, isKind: (value: StoredValue) => boolean = () => true): Check =>
  (value, at) => {
    const items = isKind(value) ? collectionOf(value) : undefined;
    return items === undefined ? wrong(value, at) : items.flatMap((item, i) => check(item, [...at, i]));
  };

/** The checks of the fields of a map, by their keys without the "~:". */
export interface Fields {
  required?: Readonly<Record<string, Check>>;
  optional?: Readonly<Record<string, Check>>;
}

/** A map that has each required field, and whose known fields pass their checks. The absent fields come first. */
export function fields({ required = {}, optional = {} }: Fields): Check {
  const checks = new Map(Object.entries({ ...optional, ...required }).map(([field, check]) => [tag(field), check]));
  return (value, at) => {
    const entries = entriesOf(value);
    if (entries === undefined) return wrong(value, at);
    const absent = Object.keys(required).filter((field) => entries[tag(field)] === undefined);
    return [
      ...absent.map((field): FieldProblem => ({ path: [...at, field], reason: "missing" })),
      ...Object.entries(entries).flatMap(([key, item]) => checks.get(key)?.(item, [...at, untag(key)]) ?? []),
    ];
  };
}
