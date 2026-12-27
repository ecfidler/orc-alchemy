// The export of packs as an .orcbrew file: the check of each pack, the
// repair of what the check finds, and the text.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). Port of validate-before-export of
// import_validation.cljs, of validateForExport and orcbrewToEdn in
// facade.cljs of the fork, and of packages/app/src/engine/orcbrew-export.ts.

import { printEdn } from "../edn/index.ts";
import { cleanNils } from "./clean.ts";
import { CONTENT_TYPES, isContentKey, isQualifiedKey, packEntries, unqualify } from "./content.ts";
import { plainKey, plainValue, prStr } from "./display.ts";
import { fillMissingFields, isBlank, missingFields } from "./fill.ts";
import {
  collectionItems,
  type Homebrew,
  isStoredMap,
  isStoredText,
  listItems,
  type StoredMap,
  type StoredPlugin,
  type StoredValue,
  storedText,
  storedToEdn,
  textOf,
  untag,
} from "./stored.ts";
import { packErrors } from "./validate.ts";

/** The packs to check or to export. */
export interface ExportOptions {
  /** The one pack. Without it, all packs. */
  pack?: string;
}

export interface OrcbrewToEdnOptions extends ExportOptions {
  /** Write the text with line breaks and indents. */
  pretty?: boolean;
}

export interface OrcbrewExportOptions extends OrcbrewToEdnOptions {
  /**
   * Export even if the check fails: with placeholders for the missing
   * required fields, and each item problem repaired.
   */
  anyway?: boolean;
}

/** The required fields that one item does not have. */
export interface MissingFieldsItem {
  key: string;
  name: unknown;
  /** The missing fields, such as "name". */
  "missing-fields": string[];
  /** How many traits of the item have no name. */
  "traits-missing-names": number;
}

/** An item that a new import of the file would change. */
export interface ItemProblem {
  /** The content type, such as "orcpub.dnd.e5/feats". */
  "content-type": string;
  key: string;
  /**
   * "key" when the :key of the item is not its key in the pack,
   * "option-pack" when its option pack is blank, and "nil" when it has a
   * nil that the import would remove or replace.
   */
  rule: "key" | "option-pack" | "nil";
}

/** The check of one pack. */
export interface PackExportCheck {
  /** False when the pack has an entry in errors or in itemProblems. */
  valid: boolean;
  warnings: string[];
  errors: string[];
  /** The items without a required field, for each content type. */
  missingFields: { "content-type": string; "invalid-items": MissingFieldsItem[] }[];
  /** True when an item has no required field. Then errors does not list the problems of the structure. */
  hasMissingRequiredFields: boolean;
  itemProblems: ItemProblem[];
}

/** The result of validateForExport. */
export interface ExportCheck {
  /** False when a checked pack is not valid. */
  valid: boolean;
  /** The check of each pack, by its name. */
  packs: Record<string, PackExportCheck>;
  /** The homebrew with placeholders for the missing fields of the checked packs, and with each item of itemProblems repaired. */
  filled: Homebrew;
}

/** Why one pack fails the check, in words that the user can read. */
export interface PackProblems {
  pack: string;
  problems: string[];
}

/** The file, or the problems of each pack that fails the check. */
export type OrcbrewExportResult = { fileName: string; text: string } | { invalid: PackProblems[] };

/** The packs to export, by their stored names. */
function packsOf(homebrew: Homebrew, pack: string | undefined): Homebrew {
  if (pack === undefined) return homebrew;
  const name = storedText(pack);
  const plugin = Object.hasOwn(homebrew, name) ? homebrew[name] : undefined;
  if (plugin === undefined) throw new Error(`No pack named ${JSON.stringify(pack)} in homebrew`);
  return { [name]: plugin };
}

// The check.

/** How many traits have no name. An entry of a map counts as a trait without one, as in the compiled engine. */
function unnamedTraits(traits: StoredValue | undefined): number {
  if (isStoredMap(traits)) return Object.keys(traits).length;
  const items = collectionItems(traits) ?? listItems(traits) ?? [];
  return items.filter((trait) => !isStoredMap(trait) || isBlank(trait["~:name"])).length;
}

function checkMissingFields(plugin: StoredPlugin): PackExportCheck["missingFields"] {
  return Object.entries(plugin).flatMap(([type, items]) => {
    if (!isContentKey(type) || !isStoredMap(items)) return [];
    const invalid = Object.entries(items).flatMap(([key, value]): MissingFieldsItem[] => {
      const item = isStoredMap(value) ? value : {};
      const fields = Object.keys(missingFields(item, type)).map(untag);
      const traits = unnamedTraits(item["~:traits"]);
      if (fields.length + traits === 0) return [];
      return [{ key: plainKey(key), name: plainValue(item["~:name"] ?? null), "missing-fields": fields, "traits-missing-names": traits }];
    });
    return invalid.length === 0 ? [] : [{ "content-type": untag(type), "invalid-items": invalid }];
  });
}

function warningsOf(plugin: StoredPlugin): string[] {
  const nils = Object.entries(plugin).flatMap(([key, value]) =>
    value === null ? [`Found nil value for key: ${isStoredText(key) ? textOf(key) : prStr(key)}`] : [],
  );
  const noPack = Object.entries(plugin).flatMap(([type, items]) => {
    if (!isQualifiedKey(type) || !isStoredMap(items)) return [];
    return Object.entries(items).flatMap(([key, item]) =>
      isStoredMap(item) && (item["~:option-pack"] ?? "") === "" ? [`Item ${unqualify(type)}/${unqualify(plainKey(key))} has missing option-pack`] : [],
    );
  });
  return [...nils, ...noPack];
}

/** The item as an import would leave it, and the rules that it breaks. */
function repairItem(item: StoredMap, key: string, pack: string): { item: StoredMap; rules: ItemProblem["rule"][] } {
  const noPack = isBlank(item["~:option-pack"]);
  const { data, changes } = cleanNils({ ...item, "~:key": key, ...(noPack && { "~:option-pack": pack }) });
  const rules: ItemProblem["rule"][] = [];
  if (item["~:key"] !== key) rules.push("key");
  if (noPack) rules.push("option-pack");
  // A nil that the import keeps is a change too, so that the import log has it.
  if (changes.some(({ type }) => type !== "preserved-nil")) rules.push("nil");
  return { item: data, rules };
}

function checkPack(name: string, plugin: StoredPlugin): { check: PackExportCheck; repaired: StoredPlugin } {
  const itemProblems: ItemProblem[] = [];
  // A new object for each content type with a repair, and not one for each item.
  const repairs = new Map<string, StoredMap>();
  for (const { type, key, item } of isStoredMap(plugin) ? packEntries(plugin) : []) {
    if (!isStoredMap(item)) continue;
    const { item: fixed, rules } = repairItem(item, key, name);
    if (rules.length === 0) continue;
    itemProblems.push(...rules.map((rule) => ({ "content-type": untag(type), key: plainKey(key), rule })));
    const items = repairs.get(type) ?? {};
    items[key] = fixed;
    repairs.set(type, items);
  }
  const missing = isStoredMap(plugin) ? checkMissingFields(plugin) : [];
  const errors = missing.length > 0 ? ["Some items are missing required fields (names, etc.)"] : packErrors(plugin);
  const check: PackExportCheck = {
    valid: errors.length === 0 && itemProblems.length === 0,
    warnings: isStoredMap(plugin) ? warningsOf(plugin) : [],
    errors,
    missingFields: missing,
    hasMissingRequiredFields: missing.length > 0,
    itemProblems,
  };
  const groups = [...repairs].map(([type, items]) => [type, { ...(plugin[type] as StoredMap), ...items }] as const);
  return { check, repaired: groups.length === 0 ? plugin : { ...plugin, ...Object.fromEntries(groups) } };
}

/**
 * Checks packs before an export: the required fields and the structure, as
 * the export buttons of the old app did, and the key, the option pack and
 * the nils of each item, as a new import needs them. Changes nothing:
 * `filled` is the homebrew to export when a check fails and the user wants
 * the file anyway. Throws when `pack` is not in the homebrew.
 */
export function validateForExport(homebrew: Homebrew, { pack }: ExportOptions = {}): ExportCheck {
  const checked = Object.entries(packsOf(homebrew, pack)).map(([name, plugin]) => ({ name, ...checkPack(name, plugin) }));
  const repaired = Object.fromEntries(checked.map((one) => [one.name, one.repaired]));
  return {
    valid: checked.every(({ check }) => check.valid),
    packs: Object.fromEntries(checked.map(({ name, check }) => [plainKey(name), check])),
    filled: { ...homebrew, ...(fillMissingFields(repaired).data as Homebrew) },
  };
}

// The file.

/**
 * The .orcbrew text of the homebrew. With `pack`, that pack alone, which an
 * import loads under the name of the file. Without it, all packs by their
 * names. Checks and changes nothing: call validateForExport first. Throws
 * when `pack` is not in the homebrew.
 */
export function orcbrewToEdn(homebrew: Homebrew, { pack, pretty = false }: OrcbrewToEdnOptions = {}): string {
  const packs = packsOf(homebrew, pack);
  const data = pack === undefined ? packs : (packs[storedText(pack)] ?? null);
  return printEdn(storedToEdn(data), { pretty });
}

const ITEM_PROBLEM_TEXT: Readonly<Record<ItemProblem["rule"], string>> = {
  key: "its key is not its map key",
  "option-pack": "its pack name (option-pack) is blank",
  nil: "it has an empty value that the importer would remove",
};

/** "orcpub.dnd.e5/subclasses" as "Subclass", for a problem line. */
function typeName(type: string): string {
  const name = CONTENT_TYPES.find((entry) => entry.type === type)?.one ?? type;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function problemsOf(check: PackExportCheck): string[] {
  const missing = check.missingFields.flatMap(({ "content-type": type, "invalid-items": items }) =>
    items.map((item) => {
      const fields = [...item["missing-fields"]];
      if (item["traits-missing-names"] > 0) fields.push(`the name of ${item["traits-missing-names"]} traits`);
      return `${typeName(type)} ${item.name ?? item.key}: missing ${fields.join(", ")}`;
    }),
  );
  const items = check.itemProblems.map(({ "content-type": type, key, rule }) => `${typeName(type)} ${key}: ${ITEM_PROBLEM_TEXT[rule]}`);
  return [...missing, ...items, ...check.errors];
}

/**
 * The .orcbrew file of one pack, or of all packs as all-content.orcbrew.
 * When a pack fails validateForExport, gives the problems of each such pack
 * and no file, unless `anyway`. The packs are written as they are, so the
 * caller first removes the magic items, for which the old app has no content
 * type.
 */
export function exportOrcbrew(homebrew: Homebrew, { pack, pretty = false, anyway = false }: OrcbrewExportOptions = {}): OrcbrewExportResult {
  const { valid, packs, filled } = validateForExport(homebrew, { pack });
  if (!valid && !anyway) {
    const invalid = Object.entries(packs).filter(([, check]) => !check.valid);
    return { invalid: invalid.map(([name, check]) => ({ pack: name, problems: problemsOf(check) })) };
  }
  const text = orcbrewToEdn(valid ? homebrew : filled, { pack, pretty });
  return { fileName: pack === undefined ? "all-content.orcbrew" : `${pack}.orcbrew`, text };
}
