// Placeholders for the required fields of the items of an .orcbrew import,
// and new names for the options of a selection that have the same name.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of the required fields and the
// selection option deduplication of import_validation.cljs.

import { nameToKey } from "../core/template.ts";
import type { Fixed } from "./clean.ts";
import { mapImportItems } from "./content.ts";
import { plainKey } from "./display.ts";
import { identityOf, isStoredMap, isStoredText, type StoredMap, type StoredValue, storedText, textOf, untag } from "./stored.ts";
import type { ImportChange } from "./types.ts";

/** True for no value, nil and a text of spaces. */
export const isBlank = (value: StoredValue | undefined) => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/** The name that an item of each content type gets when it has none. */
const MISSING_NAMES: Readonly<Record<string, string>> = {
  "~:orcpub.dnd.e5/classes": "[Missing Name]",
  "~:orcpub.dnd.e5/subclasses": "[Missing Subclass Name]",
  "~:orcpub.dnd.e5/races": "[Missing Race Name]",
  "~:orcpub.dnd.e5/subraces": "[Missing Subrace Name]",
  "~:orcpub.dnd.e5/backgrounds": "[Missing Background Name]",
  "~:orcpub.dnd.e5/feats": "[Missing Feat Name]",
  "~:orcpub.dnd.e5/spells": "[Missing Spell Name]",
  "~:orcpub.dnd.e5/monsters": "[Missing Monster Name]",
  "~:orcpub.dnd.e5/invocations": "[Missing Invocation Name]",
  "~:orcpub.dnd.e5/boons": "[Missing Boon Name]",
  "~:orcpub.dnd.e5/languages": "[Missing Language Name]",
  "~:orcpub.dnd.e5/selections": "[Missing Selection Name]",
  "~:orcpub.dnd.e5/encounters": "[Missing Encounter Name]",
};

/** The placeholders of the required fields that the item does not have. A subclass with no class and a subrace with no race get none. */
export function missingFields(item: StoredMap, type: string): StoredMap {
  const missing: StoredMap = {};
  const name = MISSING_NAMES[type];
  if (name === undefined) return missing;
  if (isBlank(item["~:name"])) missing["~:name"] = name;
  if (type === "~:orcpub.dnd.e5/spells") {
    if (typeof item["~:level"] !== "number") missing["~:level"] = 0;
    if (isBlank(item["~:school"])) missing["~:school"] = "unknown";
  }
  return missing;
}

/** The vector with a name for each map, or nil, that has none, and how many got one. A value of another form stays, for the validation. */
function fillNames(values: StoredValue[], nameOf: (index: number) => string): { filled: StoredValue[]; count: number } {
  let count = 0;
  const filled = values.map((value, i) => {
    if (value !== null && !isStoredMap(value)) return value;
    if (!isBlank(value?.["~:name"])) return value;
    count++;
    return { ...value, "~:name": nameOf(i) };
  });
  return { filled, count };
}

/** The data with a placeholder for each required field that an item, a trait or an option does not have. */
export function fillMissingFields(data: StoredMap): Fixed {
  const details: object[] = [];
  const filled = mapImportItems(data, (item, { type, key, pack }) => {
    const missing = missingFields(item, type);
    const result = { ...item, ...missing };
    const fillField = (field: string, nameOf: (index: number) => string) => {
      const values = result[field];
      if (!Array.isArray(values)) return 0;
      const names = fillNames(values, nameOf);
      result[field] = names.filled;
      return names.count;
    };
    const fields = Object.keys(missing).map(untag);
    const traits = fillField("~:traits", () => "[Missing Trait Name]");
    const options = fillField("~:options", (i) => `[Option ${i + 1}]`);
    if (fields.length + traits + options === 0) return item;
    details.push({
      key: plainKey(key),
      changes: { fields, "traits-fixed": traits, "options-fixed": options },
      "content-type": untag(type),
      ...(pack !== undefined && { plugin: plainKey(pack) }),
    });
    return result;
  });
  const description = `Filled ${details.length} item(s) with missing required fields (names, etc.)`;
  return { data: filled, changes: details.length > 0 ? [{ type: "filled-required-fields", description, details }] : [] };
}

// Options with the same name.

function optionKey(option: StoredValue): string | undefined {
  const name = isStoredMap(option) ? option["~:name"] : undefined;
  return isStoredText(name) && !isBlank(name) ? nameToKey(textOf(name)) : undefined;
}

/** What an option holds apart from its name and its key. */
function optionContent(option: StoredValue): string {
  if (!isStoredMap(option)) return identityOf(option);
  const { "~:name": _name, "~:key": _key, ...content } = option;
  return identityOf(content);
}

/** The options that share a key: one of them when they are the same, else all of them, with a number after the name of each later one. */
function settleOptions(options: StoredMap[], changes: ImportChange[]): StoredValue[] {
  const names = options.map((option) => textOf(String(option["~:name"])));
  if (new Set(options.map(optionContent)).size === 1) {
    changes.push({ type: "dedup-identical", description: `Removed ${options.length - 1} duplicate option(s) named '${names[0]}'` });
    return options.slice(0, 1);
  }
  changes.push({ type: "dedup-renamed", description: `Renamed ${options.length} options with duplicate name '${names[0]}' to unique names` });
  return options.map((option, i) => {
    if (i === 0) return option;
    const name = `${names[i]} ${i + 1}`;
    return { ...option, "~:name": storedText(name), "~:key": `~:${nameToKey(name)}` };
  });
}

/** The options with those of the same key together, as the compiled engine writes them, and each key once. */
function dedupOptions(options: StoredValue[], changes: ImportChange[]): StoredValue[] {
  if (options.length < 2) return options;
  const byKey = new Map<string | undefined, StoredValue[]>();
  for (const option of options) {
    const key = optionKey(option);
    const same = byKey.get(key);
    if (same === undefined) byKey.set(key, [option]);
    else same.push(option);
  }
  return [...byKey].flatMap(([key, same]) => (key === undefined || same.length < 2 ? same : settleOptions(same as StoredMap[], changes)));
}

/** The data with each option of a selection inside an item under its own name. */
export function dedupSelectionOptions(data: StoredMap): Fixed {
  const details: object[] = [];
  const deduped = mapImportItems(data, (item, { type, key, pack }) => {
    const selections = item["~:selections"];
    if (!isStoredMap(selections)) return item;
    const changes: ImportChange[] = [];
    const settled = Object.entries(selections).map(([name, selection]) => {
      const options = isStoredMap(selection) ? selection["~:options"] : undefined;
      if (!isStoredMap(selection) || !Array.isArray(options)) return [name, selection];
      return [name, { ...selection, "~:options": dedupOptions(options, changes) }];
    });
    const place = { "item-key": plainKey(key), "content-type": untag(type), ...(pack !== undefined && { plugin: plainKey(pack) }) };
    details.push(...changes.map((change) => ({ ...change, ...place })));
    return { ...item, "~:selections": Object.fromEntries(settled) };
  });
  const description = `Deduplicated ${details.length} selection option(s) with duplicate names`;
  return { data: deduped, changes: details.length > 0 ? [{ type: "dedup-selection-options", description, details }] : [] };
}
