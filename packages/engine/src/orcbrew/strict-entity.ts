// The converter of a strict entity of the old engine to the plain entity of
// the 2014 engine. The numbers R1 to R10 are the quirks of old records.
// Specs: docs/plan/01-compatibility-contract.md ("C2") and
// docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import type { OptionValue, StrictOption, StrictSelection } from "../core/entity.ts";
import { ABILITIES_2014, type Entity2014, ITEM_LISTS_2014 } from "../rules2014/built.ts";
import { CharacterImportError } from "./import-error.ts";
import { anyItems, isStoredMap, type StoredMap, type StoredValue, textOf } from "./stored.ts";
import { bareKey, entriesOf, isEmptyValue, partsOf, readInteger, readKey, untaggedValue } from "./strict-parts.ts";
import { type ClassNames, type CustomItemIssue, readItemState, valuesOfStrict } from "./strict-values.ts";

const ABILITY_KEYS: ReadonlySet<string> = new Set(ABILITIES_2014);
const ITEM_LISTS: ReadonlySet<string> = new Set(ITEM_LISTS_2014);

type Path = readonly string[];

/** A part of a strict entity that the plain entity cannot hold. */
export type StrictEntityIssue =
  /** The old app let the user pick more than the rules allow in this selection. The engine has no such switch. */
  { reason: "homebrew-selection"; path: string[] } | CustomItemIssue;

type ReportEntityIssue = (issue: StrictEntityIssue) => void;

const damaged = (path: Path, message: string) => new CharacterImportError("damaged-character", message, { path });

/** The six scores by ability. A score that is not a number is left out. */
function abilityScores(map: StoredMap): Record<string, number> {
  const scores = Object.entries(partsOf(map)).flatMap(([ability, value]) => {
    const score = ABILITY_KEYS.has(ability) ? readInteger(value) : undefined;
    return score === undefined ? [] : [[ability, score] as const];
  });
  return Object.fromEntries(scores);
}

/** R4: the value of an option. A 0 and an empty text are values. */
function valueOfOption(parts: StoredMap, selectionKey: string): OptionValue | undefined {
  const { "map-value": map, "int-value": int, "string-value": text } = parts;
  // An item with no map has no flag, so it is not equipped.
  if (ITEM_LISTS.has(selectionKey)) return readItemState(isStoredMap(map) ? map : { quantity: int ?? null });
  if (isStoredMap(map)) return selectionKey === "ability-scores" ? abilityScores(map) : (untaggedValue(map, bareKey) as OptionValue);
  const number = readInteger(int);
  if (number !== undefined) return number;
  if (typeof text === "string") return readKey(text) ?? textOf(text);
  return text === undefined || text === null ? undefined : String(text);
}

function convertOption(raw: StoredValue, selectionPath: Path, report: ReportEntityIssue): StrictOption {
  const selectionKey = selectionPath.at(-1) as string;
  const parts = isStoredMap(raw) ? partsOf(raw) : {};
  const key = readKey(parts.key);
  if (key === undefined) throw damaged(selectionPath, `An option of the selection "${selectionKey}" is not a map with a keyword key.`);
  const path = [...selectionPath, key];
  const value = valueOfOption(parts, selectionKey);
  const nested = convertSelections(parts.selections, path, report) ?? [];
  return { key, ...(value === undefined ? {} : { value }), ...(nested.length > 0 ? { selections: nested } : {}) };
}

/** R1: an old item list can be a map of the item key to its value, in place of a list of options. */
function itemsOfMap(map: StoredMap): StoredValue[] {
  return entriesOf(map).map(([key, value]) => ({ "~:key": key, ...(isStoredMap(value) ? { "~:map-value": value } : { "~:int-value": value }) }));
}

/** The options of a multiselect. R9: two of them can have the same key, and both stay. */
function convertOptions(raw: StoredValue, path: Path, report: ReportEntityIssue): StrictOption[] {
  const isItemMap = ITEM_LISTS.has(path.at(-1) as string) && isStoredMap(raw);
  const options = isItemMap ? itemsOfMap(raw) : anyItems(raw);
  if (options === undefined) throw damaged(path, `The options of the selection "${path.at(-1)}" are not a list.`);
  return options.map((option) => convertOption(option, path, report));
}

function convertSelection(raw: StoredValue, parentPath: Path, report: ReportEntityIssue): StrictSelection {
  const parts = isStoredMap(raw) ? partsOf(raw) : {};
  const key = readKey(parts.key);
  if (key === undefined) throw damaged(parentPath, "A selection is not a map with a keyword key.");
  const path = [...parentPath, key];
  if (parts["homebrew?"] === true) report({ reason: "homebrew-selection", path });
  const { option = null, options = null } = parts;
  if (options !== null) return { key, options: convertOptions(options, path, report) };
  return option === null ? { key } : { key, option: convertOption(option, path, report) };
}

/** The selections of an entity or of an option, or undefined when it has none. */
function convertSelections(raw: StoredValue | undefined, path: Path, report: ReportEntityIssue): StrictSelection[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  const selections = anyItems(raw);
  if (selections === undefined) throw damaged(path, "The selections are not a list.");
  return selections.map((selection) => convertSelection(selection, path, report));
}

/** Options for transitToEntity2014. */
export interface StrictEntityOptions {
  /** The names of a class by its key. The old app keeps the prepared spells by the name of the class. */
  classNames?: ClassNames;
  /** Takes each part that the plain entity cannot hold. */
  report?: ReportEntityIssue;
}

/**
 * The plain entity of a strict entity in verbose Transit-JSON. The play state
 * is not in it: storedPlayOf reads it. Throws a CharacterImportError for a
 * value that is not a strict entity, and for an entity with no choices and
 * no values.
 */
export function transitToEntity2014(raw: unknown, { classNames, report = () => {} }: StrictEntityOptions = {}): Entity2014 {
  const notCharacter = (message: string) => new CharacterImportError("not-a-character", message);
  if (!isStoredMap(raw)) throw notCharacter("A strict entity is a map.");
  // A plain key without "~:" is not Transit: the values below it would be lost.
  const tagged = Object.fromEntries(Object.entries(raw).filter(([key]) => key.startsWith("~:")));
  const { selections: rawSelections, values: rawValues = null } = partsOf(tagged);
  const selections = convertSelections(rawSelections, [], report);
  if (selections === undefined) throw notCharacter("A strict entity has selections.");
  if (selections.length === 0 && isEmptyValue(rawValues)) throw notCharacter("The strict entity is empty.");
  const classKeys = selections.flatMap(({ key, options = [] }) => (key === "class" ? options.map((option) => option.key) : []));
  const values = isStoredMap(rawValues) ? valuesOfStrict(rawValues, classKeys, { classNames, report }) : {};
  return Object.keys(values).length > 0 ? { selections, values } : { selections };
}
