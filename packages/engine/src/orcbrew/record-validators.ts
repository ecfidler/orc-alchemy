// The validators of the homebrew records: the checks that the forms of the
// old app run when they save an item, and the check of a custom magic item
// by the old server. Spec: docs/design/2014-engine.md ("Legacy DMV character
// and magic-item import/export"). Port of orcpub.facade.validators of the
// fork and of the specs that it uses.

import { nameToKey } from "../core/template.ts";
import { normalizeTexts } from "./clean.ts";
import { MAGIC_ITEM_NAMESPACE } from "./content.ts";
import {
  type Check,
  each,
  type FieldProblem,
  type Fields,
  fields,
  flag,
  int,
  intBetween,
  isA,
  isBlankText,
  keyKeyword,
  keyword,
  nameText,
  natural,
  sequence,
  text,
} from "./record-specs.ts";
import { isStoredKeyword, isStoredMap, isStoredSet, isStoredText, listItems, type StoredMap, type StoredValue, tag, textOf } from "./stored.ts";

/** The result of a validator. */
export interface RecordValidation {
  /** True when there are no problems. */
  ok: boolean;
  problems: FieldProblem[];
  /**
   * The record as the old app saves it: its texts normalized, and its key from its name when it has no key. A magic item
   * stays as it is.
   */
  item: StoredMap;
}

/** Checks one stored record. Throws for a value that is not a map. */
export type RecordValidator = (record: StoredMap) => RecordValidation;

/** The fields of each homebrew record. */
const HOMEBREW = { name: nameText, key: keyKeyword, "option-pack": text };

const homebrew = ({ required, optional }: Fields = {}) => fields({ required: { ...HOMEBREW, ...required }, optional });

const spell = fields({
  required: { name: nameText, key: keyKeyword, school: text, level: intBetween(0, 9) },
  optional: {
    "casting-time": text,
    duration: text,
    range: text,
    source: keyword,
    page: natural,
    summary: text,
    components: fields({ optional: { verbal: flag, somatic: flag, material: flag, "material-component": text } }),
    description: text,
  },
});

/** At least one class has the spell, and each class is a keyword. */
const spellLists = isA((lists) => isStoredMap(lists) && Object.values(lists).includes(true) && Object.keys(lists).every(isStoredKeyword));

const monsterHitPoints = fields({ required: { die: natural, "die-count": natural }, optional: { modifier: isA((value) => typeof value === "number") } });

const inNamespace = (namespace: string, checks: Readonly<Record<string, Check>>) =>
  Object.fromEntries(Object.entries(checks).map(([field, check]) => [`${namespace}${field}`, check]));

const magicItem = fields({
  required: inNamespace(MAGIC_ITEM_NAMESPACE, { name: nameText }),
  optional: inNamespace(MAGIC_ITEM_NAMESPACE, {
    type: keyKeyword,
    rarity: keyword,
    description: text,
    "magical-attack-bonus": int,
    "magical-damage-bonus": int,
    modifiers: each(fields({ required: { "orcpub.modifiers/key": keyword }, optional: { "orcpub.modifiers/args": sequence } })),
    subtypes: each(keyword),
    attunement: each(keyword),
  }),
});

/** The options whose names give the same key. A missing or blank name is a problem of the name itself. */
function duplicateOptions(record: StoredMap): FieldProblem[] {
  const options = record["~:options"];
  const items = Array.isArray(options) ? options : (listItems(options) ?? []);
  const keys = items.map((option) => {
    const name = isStoredMap(option) ? option["~:name"] : undefined;
    return isStoredText(name) && !isBlankText(name) ? nameToKey(textOf(name)) : undefined;
  });
  return keys.flatMap((key, i) =>
    key !== undefined && keys.some((other, j) => other === key && j !== i) ? [{ path: ["options", i, "name"], reason: "duplicate" as const }] : [],
  );
}

/** The record with the key of its name, when it has a name and no key. */
function withKey(record: StoredMap): StoredMap {
  const name = record["~:name"];
  const hasKey = record["~:key"] !== undefined && record["~:key"] !== null;
  return hasKey || !isStoredText(name) || isBlankText(name) ? record : { ...record, "~:key": tag(nameToKey(textOf(name))) };
}

const isAt = ({ path }: FieldProblem, field: string) => path.length === 1 && path[0] === field;

/** Each problem one time. A key comes from the name, so a problem of the name hides the problem of the key. */
function reported(problems: readonly FieldProblem[]): FieldProblem[] {
  const unique = [...new Map(problems.map((problem) => [JSON.stringify(problem), problem])).values()];
  return unique.some((problem) => isAt(problem, "name")) ? unique.filter((problem) => !isAt(problem, "key")) : unique;
}

function assertMap(type: string, record: StoredValue): void {
  if (!isStoredMap(record)) throw new Error(`The ${type} record is not a map.`);
}

/** The validator of a homebrew type. `more` checks the record before the change of its texts, as the old app does. */
const validator =
  (type: string, checks: readonly Check[], more: (record: StoredMap) => FieldProblem[] = () => []): RecordValidator =>
  (record) => {
    assertMap(type, record);
    // The key comes from the name before the change of its text: a curly quote gives another key than a straight one.
    const item = normalizeTexts(withKey(record)).data as StoredMap;
    const problems = reported([...checks.flatMap((check) => check(item, [])), ...more(record)]);
    return { ok: problems.length === 0, problems, item };
  };

/** The validators by record type. */
export const validate = {
  race: validator("race", [homebrew({ optional: { languages: each(text, isStoredSet) } })]),
  subrace: validator("subrace", [homebrew({ required: { race: keyKeyword } })]),
  class: validator("class", [homebrew()]),
  subclass: validator("subclass", [homebrew({ required: { class: keyKeyword } })]),
  background: validator("background", [homebrew()]),
  feat: validator("feat", [homebrew()]),
  spell: validator("spell", [spell, fields({ required: { "option-pack": text } }), fields({ required: { "spell-lists": spellLists } })]),
  language: validator("language", [homebrew()]),
  invocation: validator("invocation", [homebrew()]),
  boon: validator("boon", [homebrew()]),
  selection: validator(
    "selection",
    [homebrew({ optional: { options: each(fields({ required: { name: nameText }, optional: { description: text } }), Array.isArray) } })],
    duplicateOptions,
  ),
  monster: validator("monster", [homebrew({ required: { "hit-points": monsterHitPoints } })]),
  encounter: validator("encounter", [homebrew()]),
  /** A custom magic item, as the old server checks it: with no key, and its texts as they are. */
  magicItem: (record: StoredMap): RecordValidation => {
    assertMap("magicItem", record);
    const problems = reported(magicItem(record, []));
    return { ok: problems.length === 0, problems, item: record };
  },
} satisfies Record<string, RecordValidator>;
