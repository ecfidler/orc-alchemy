// The two ways to accept the data of an .orcbrew import: the progressive
// one leaves out what is not valid, and the strict one refuses all of it.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of the import strategies of
// import_validation.cljs, and of the ::plugin and ::plugins specs of
// orcpub.dnd.e5, with the text of their errors.

import { isContentKey, isMultiPlugin, isQualifiedKey, packEntries } from "./content.ts";
import { plainKey, prStr } from "./display.ts";
import { isStoredKeyword, isStoredMap, isStoredText, type StoredMap, type StoredValue, textOf, untag } from "./stored.ts";
import type { SkippedItem } from "./types.ts";

/** The outcome of the validation: the data to load, or the errors that refuse it. */
export interface Validated {
  data: StoredMap | null;
  errors: string[];
  imported?: number;
  skipped?: SkippedItem[];
}

interface Problem {
  /** The place of the value: keys as text, and 0 or 1 for the key or the value of a map entry. */
  at: string[];
  /** The predicate that fails, as Clojure's spec names it. */
  pred: string;
  value: StoredValue;
}

const IS_MAP = "cljs.core/map?";
const HAS_OPTION_PACK = "(cljs.core/fn [%] (cljs.core/contains? % :option-pack))";
const IS_CONTENT_KEY =
  '(cljs.core/fn [v] (cljs.core/or (cljs.core/= v :disabled?) (cljs.core/and (cljs.core/qualified-keyword? v) (orcpub.common/keyword-starts-with-letter? v) (cljs.core/= (cljs.core/namespace v) "orcpub.dnd.e5"))))';

const startsWithLetter = (key: string) => isStoredKeyword(key) && /^[a-zA-Z]/.test(untag(key).replace(/^.*\//, ""));
const isPluginKey = (key: string) => key === "~:disabled?" || (isContentKey(key) && startsWithLetter(key));

type Check = (value: StoredValue, at: string[]) => Problem[];

/** The problems of a map: those of each key, and those of each value. */
function checkEntries(isKey: (key: string) => boolean, keyPred: string, check: Check): Check {
  return (value, at) => {
    if (!isStoredMap(value)) return [{ at, pred: IS_MAP, value }];
    return Object.entries(value).flatMap(([key, item]) => {
      const place = [...at, isStoredText(key) ? textOf(key) : prStr(key)];
      const ofKey = isKey(key) ? [] : [{ at: [...place, "0"], pred: keyPred, value: key }];
      return [...ofKey, ...check(item, [...place, "1"])];
    });
  };
}

const checkItem: Check = (value, at) => {
  if (!isStoredMap(value)) return [{ at, pred: IS_MAP, value }];
  const pack = value["~:option-pack"];
  if (pack === undefined) return [{ at, pred: HAS_OPTION_PACK, value }];
  return isStoredText(pack) ? [] : [{ at: [...at, ":option-pack"], pred: "cljs.core/string?", value: pack }];
};

const checkItems = checkEntries(startsWithLetter, "orcpub.common/keyword-starts-with-letter?", checkItem);

const checkContent: Check = (value, at) => {
  if (typeof value === "boolean") return [];
  const problems = checkItems(value, at);
  return problems.length === 0 ? [] : [...problems, { at, pred: "cljs.core/boolean?", value }];
};

const checkPlugin = checkEntries(isPluginKey, IS_CONTENT_KEY, checkContent);
const checkPlugins = checkEntries(isStoredText, "cljs.core/string?", checkPlugin);

function problemText({ at, pred, value }: Problem): string {
  const where = at.length === 0 ? "at root" : `at ${at.join(" > ")}`;
  const text = `  • ${where}: Failed validation: ${pred}`;
  if (value === null) return text;
  const got = prStr(value);
  return `${text}\n    Got: ${got.length > 50 ? `${got.slice(0, 47)}...` : got}`;
}

const problemsText = (problems: Problem[]) => `Validation errors found:\n${problems.map(problemText).join("\n")}`;

/** The text of the errors in the structure of one pack, or [] when it is valid. */
export function packErrors(plugin: StoredValue): string[] {
  const problems = checkPlugin(plugin, []);
  return problems.length === 0 ? [] : [problemsText(problems)];
}

/** Accepts the data only when all of it is valid. */
export function validateStrict(data: StoredMap): Validated {
  const single = checkPlugin(data, []);
  if (single.length === 0) return { data, errors: [] };
  const multi = checkPlugins(data, []);
  if (multi.length === 0) return { data, errors: [] };
  const error = `Invalid plugin structure\n\n${problemsText(single)}\n\nIf this is a multi-plugin file:\n${problemsText(multi)}`;
  return { data: null, errors: [error] };
}

/** The packs of a file that are maps, each without the items that are not. The engine does not check the items further. */
function validatePacks(data: StoredMap): Validated {
  const skipped: SkippedItem[] = [];
  let imported = 0;
  const packs = Object.entries(data).flatMap(([pack, plugin]) => {
    if (!isStoredMap(plugin)) {
      skipped.push({ key: plainKey(pack), errors: ["The pack is not a map"] });
      return [];
    }
    const kept = Object.entries(plugin).map(([type, items]) => {
      if (!isContentKey(type) || !isStoredMap(items)) return [type, items];
      const valid = Object.entries(items).filter(([key, item]) => {
        if (isStoredMap(item)) return true;
        skipped.push({ errors: problemsText(checkItem(item, [])), key: plainKey(key), plugin: plainKey(pack) });
        return false;
      });
      imported += valid.length;
      return [type, Object.fromEntries(valid)];
    });
    return [[pack, Object.fromEntries(kept)]];
  });
  if (packs.length === 0) return { data: null, errors: ["No pack in the file is a map"], skipped };
  return { data: Object.fromEntries(packs), errors: [], imported, skipped };
}

function validatePack(data: StoredMap): Validated {
  const skipped = packEntries(data).flatMap(({ key, item }): SkippedItem[] => {
    const problems = checkItem(item, []);
    return problems.length === 0 ? [] : [{ key: plainKey(key), errors: problemsText(problems) }];
  });
  let imported = 0;
  const kept = Object.entries(data).map(([type, items]) => {
    if (!isStoredMap(items)) {
      // The engine counts a content type that is not a map, such as a flag, as one item.
      if (isContentKey(type)) imported++;
      return [type, items];
    }
    if (!isQualifiedKey(type)) return [type, items];
    const valid = Object.entries(items).filter(([, item]) => checkItem(item, []).length === 0);
    if (isContentKey(type)) imported += valid.length;
    return [type, Object.fromEntries(valid)];
  });
  return { data: Object.fromEntries(kept), errors: [], imported, skipped };
}

/** Accepts the valid part of the data, and reports each pack and each item that it leaves out. */
export const validateProgressive = (data: StoredMap): Validated => (isMultiPlugin(data) ? validatePacks(data) : validatePack(data));
