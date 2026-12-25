// The cleaner of an .orcbrew import: fixes to the text, Unicode punctuation
// to ASCII, and nil values, nil keys and empty names in the data.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of the text normalization and
// the data-level cleaning of import_validation.cljs.

import { ABILITY_KEYS } from "../format/schema.ts";
import { plainPath, plainValue, type StoredPath } from "./display.ts";
import {
  asCompositeMap,
  asSet,
  compositeEntries,
  isStoredMap,
  isStoredSet,
  isStoredText,
  listItems,
  type StoredMap,
  type StoredValue,
  setItems,
  storedText,
  tag,
  textOf,
  uniqueItems,
} from "./stored.ts";
import type { ImportChange } from "./types.ts";

/** Data after a step of the import, and the fixes of the step. */
export interface Fixed<T = StoredMap> {
  data: T;
  changes: ImportChange[];
}

const UNNAMED = "Unnamed Content";

// Text fixes, before the parse.

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

/**
 * The text of a file with ":disabled? nil" as false, and without "nil nil,"
 * pairs and trailing commas. As in the compiled engine, the fixes also
 * apply inside strings.
 */
export function cleanText(text: string): Fixed<string> {
  const changes: ImportChange[] = [];
  const log = (n: number, description: string) => {
    if (n > 0) changes.push({ type: "string-fix", description });
  };
  const disabled = count(text, /disabled\?\s+nil/g);
  const step1 = text.replace(/disabled\?\s+nil/g, "disabled? false");
  const nilPairs = count(step1, /nil\s+nil\s*,/g);
  const step2 = step1.replace(/nil\s+nil\s*,\s*/g, "");
  const commas = count(step2, /,\s*\}/g) + count(step2, /,\s*\]/g);
  log(disabled, `Fixed ${disabled} 'disabled? nil' → 'disabled? false'`);
  log(nilPairs, `Removed ${nilPairs} spurious 'nil nil,' entries`);
  log(commas, `Removed ${commas} trailing comma(s)`);
  return { data: step2.replace(/,\s*\}/g, "}").replace(/,\s*\]/g, "]"), changes };
}

// Unicode punctuation.

const ASCII: Readonly<Record<string, string>> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201A": "'",
  "\u201B": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u201E": '"',
  "\u201F": '"',
  "\u2032": "'",
  "\u2033": '"',
  "\u2010": "-",
  "\u2011": "-",
  "\u2012": "-",
  "\u2013": "-",
  "\u2014": "--",
  "\u2015": "--",
  "\u00A0": " ",
  "\u2002": " ",
  "\u2003": " ",
  "\u2009": " ",
  "\u200A": " ",
  "\u200B": "",
  "\u202F": " ",
  "\u205F": " ",
  "\u2026": "...",
  "\u2022": "*",
  "\u2027": "-",
  "\u00B7": "*",
  "\u2212": "-",
  "\u00D7": "x",
  "\u00F7": "/",
  "\u2044": "/",
  "\u00AE": "(R)",
  "\u00A9": "(c)",
  "\u2122": "(TM)",
};

const NOT_ASCII = /[\u0080-\uffff]/g;

/** A text with the punctuation that word processors write, such as smart quotes and dashes, as ASCII. */
export const normalizeText = (text: string): string => text.replace(NOT_ASCII, (char) => ASCII[char] ?? char);

function normalizeValue(value: StoredValue, onChange: () => void): StoredValue {
  const each = (items: StoredValue[]) => items.map((item) => normalizeValue(item, onChange));
  if (typeof value === "string") {
    if (!isStoredText(value)) return value;
    const text = textOf(value);
    const normalized = normalizeText(text);
    if (normalized === text) return value;
    onChange();
    return storedText(normalized);
  }
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return each(value);
  if (isStoredMap(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeValue(item, onChange)]));
  if (isStoredSet(value)) return asSet(uniqueItems(each(setItems(value))));
  const list = listItems(value);
  if (list !== undefined) return each(list);
  const flat = compositeEntries(value);
  if (flat !== undefined) return asCompositeMap(flat.map((item, i) => (i % 2 === 1 ? normalizeValue(item, onChange) : item)));
  return value;
}

/** The data with each text normalized, and each list as a vector. Map keys, such as pack names, stay as they are. */
export function normalizeTexts(data: StoredValue): Fixed<StoredValue> {
  let changed = false;
  const normalized = normalizeValue(data, () => {
    changed = true;
  });
  const change = { type: "text-normalization", description: "Normalized Unicode characters (smart quotes, dashes, etc.) to ASCII" };
  return { data: normalized, changes: changed ? [change] : [] };
}

// Nil values and empty names.

/** What to do with an entry of a map: leave it out, give it a value, or undefined to look inside its value. */
type Verdict = "drop" | { value: StoredValue } | undefined;
type Visit = (key: string, value: StoredValue, path: StoredPath) => Verdict;

/** The map with each entry, at each depth, as `visit` gives it. Looks into maps, and into the maps of vectors. */
function rewriteEntries(map: StoredMap, path: StoredPath, visit: Visit): StoredMap {
  const inside = (value: StoredValue, place: StoredPath): StoredValue => {
    if (isStoredMap(value)) return rewriteEntries(value, place, visit);
    if (Array.isArray(value)) return value.map((item, i) => (isStoredMap(item) ? rewriteEntries(item, [...place, i], visit) : item));
    return value;
  };
  return Object.fromEntries(
    Object.entries(map).flatMap(([key, value]) => {
      const verdict = visit(key, value, path);
      if (verdict === "drop") return [];
      return [[key, verdict === undefined ? inside(value, [...path, key]) : verdict.value]];
    }),
  );
}

const NIL_DEFAULTS: Readonly<Record<string, StoredValue>> = { "~:disabled?": false, "~:option-pack": UNNAMED };

/** Fields where nil has a meaning. */
const NIL_KEPT = new Set(["~:spell-list-kw", "~:ability", "~:class-key"]);

/** Fields where nil is the same as no field. */
const NIL_REMOVED = new Set([...ABILITY_KEYS, "ac", "hp", "speed", "level", "modifier", "die", "die-count", "spellcasting"].map(tag));

function fixNil(changes: ImportChange[]): Visit {
  return (key, value, path) => {
    if (key === "~_") {
      changes.push({ type: "removed-nil-key", path: plainPath(path), value: plainValue(value) });
      return "drop";
    }
    if (value !== null) return undefined;
    const log = (type: string, more?: object) => changes.push({ type, path: plainPath(path), field: key.slice(2), ...more });
    const to = NIL_DEFAULTS[key];
    if (to !== undefined) {
      log("replaced-nil", { to });
      return { value: to };
    }
    if (NIL_KEPT.has(key)) log("preserved-nil");
    if (!NIL_REMOVED.has(key)) return undefined;
    log("removed-nil");
    return "drop";
  };
}

function fixEmptyOptionPack(changes: ImportChange[]): Visit {
  return (key, value, path) => {
    if (key !== "~:option-pack" || value !== "") return undefined;
    changes.push({ type: "fixed-option-pack", path: plainPath(path), from: "", to: UNNAMED });
    return { value: UNNAMED };
  };
}

/** The data with the pack named "" under a name that no other pack has. */
function renameEmptyPack(data: StoredMap, changes: ImportChange[]): StoredMap {
  if (!Object.hasOwn(data, "")) return data;
  let to = UNNAMED;
  for (let n = 2; Object.hasOwn(data, to); n++) to = `${UNNAMED} ${n}`;
  changes.push({ type: "renamed-plugin-key", from: "", to });
  const { "": pack = null, ...rest } = data;
  return { ...rest, [to]: pack };
}

/** One item without the nils that the engine cannot use, and the change for each nil. */
export function cleanNils(item: StoredMap): Fixed {
  const changes: ImportChange[] = [];
  return { data: rewriteEntries(item, [], fixNil(changes)), changes };
}

/** The data with a name for a pack without one, no empty option pack, and no nil where the engine cannot use it. */
export function cleanData(data: StoredMap): Fixed {
  const changes: ImportChange[] = [];
  const named = renameEmptyPack(data, changes);
  const packed = rewriteEntries(named, [], fixEmptyOptionPack(changes));
  return { data: rewriteEntries(packed, [], fixNil(changes)), changes };
}
