// The parts of the Compendium entry of a pack class that need an engine (ORC-397, docs/design/compendium.md "The level
// table"): the proficiencies and the level table. They come from the old engine, `@pubdoor/dmv`, by a trial character
// at each level from 1 to 20. The module stays until the Compendium reads the records of the engine
// (../engine/class-detail.ts).

import type { Built2014, TemplateOption, TemplateSelection } from "@pubdoor/dmv";
import { levelOfKey } from "../engine/builder.ts";
import { armorWeaponsText, type ClassFeatureRow } from "../engine/class-detail.ts";
import { buildTemplate, type Content, type Engine, type StrictEntity } from "../engine/engine.ts";
import { countWord, type DetailFact } from "../engine/origin-detail.ts";
import { ABILITIES, ABILITY_NAMES, abilityOfKey, keyToName, SKILLS } from "../engine/sheet-text.ts";

/** What the parts read: the engine and the content that the trial character builds against. */
export interface ClassInput {
  engine: Engine;
  content: Content;
}

// The template of the last content object, so a step does not take the JSON text of the content again.
let shapeMemo: { homebrew: Content["homebrew"]; magicItems: Content["magicItems"]; shape: TemplateSelection[] } | null = null;

/** The template for the content. It is built again only when the content changes. */
function templateShape({ homebrew, magicItems }: Content): TemplateSelection[] {
  if (shapeMemo === null || shapeMemo.homebrew !== homebrew || shapeMemo.magicItems !== magicItems)
    shapeMemo = { homebrew, magicItems, shape: buildTemplate(homebrew, { magicItems }).shape };
  return shapeMemo.shape;
}

/** The option of the class with the key in the template of the content, with its choices; undefined for no such class. */
const templateClass = (key: string, content: Content): TemplateOption | undefined =>
  templateShape(content)
    .find((s) => s.key === "class")
    ?.options.find((o) => o.key === key);

/** The trial character: the engine's new character, a barbarian at level 1, with the class in place of the barbarian. */
export const trialCharacter = ({ engine: e, content }: ClassInput, key: string): StrictEntity => {
  const empty: StrictEntity = e.emptyCharacter();
  return key === "barbarian" ? empty : (e.setClass(empty, 0, key, content) as StrictEntity);
};

/** The skill choice of a class option: "Two of Athletics, History", or "Three of your choice" when it has all the skills. Null with none. */
function skillText(option: TemplateOption | undefined): string | null {
  const selection = option?.selections?.find((s) => s.key === "skill-proficiency");
  const n = selection?.max ?? selection?.min ?? 0;
  if (selection === undefined || n <= 0) return null;
  if (selection.options.length >= SKILLS.length) return `${countWord(n)} of your choice`;
  return `${countWord(n)} of ${selection.options.map((o) => o.name).join(", ")}`;
}

/** The level options of a class option: "level-1" to "level-20". */
const levelOptions = (option: TemplateOption | undefined): TemplateOption[] => option?.selections?.find((s) => s.key === "levels")?.options ?? [];

/** The subclass selection of a class option and the level of its choice. Null when it has none. */
function subclassOf(option: TemplateOption | undefined): { selection: TemplateSelection; level: number } | null {
  for (const level of levelOptions(option)) {
    const selection = level.selections?.find((s) => (s.tags ?? []).includes("subclass"));
    const n = levelOfKey(level.key);
    if (selection && n !== null) return { selection, level: Number(n) };
  }
  return null;
}

/** The proficiencies of the class, from the trial character at level 1: each only when the class gives it. */
function proficienciesOf(input: ClassInput, key: string): DetailFact[] {
  const built = input.engine.evaluate(trialCharacter(input, key), input.content).built as Built2014;
  const saves = new Set((built["saving-throws"] ?? []).map(abilityOfKey));
  const savingThrows = ABILITIES.filter((a) => saves.has(a)).map((a) => ABILITY_NAMES[a]);
  const armorWeapons = armorWeaponsText(built["armor-profs"] ?? [], built["weapon-profs"] ?? []);
  const skills = skillText(templateClass(key, input.content));
  return [
    ...(savingThrows.length > 0 ? [{ label: "Saving throws", value: savingThrows.join(", ") }] : []),
    ...(armorWeapons === "No armor" ? [] : [{ label: "Armor and weapons", value: armorWeapons }]),
    ...(skills === null ? [] : [{ label: "Skills", value: skills }]),
  ];
}

/**
 * Whether a choice of a class is a row of the features table. Not the hit points, the levels, the starting equipment,
 * a skill or tool choice (but an expertise choice is), or the spells known of each level.
 */
function isFeatureChoice(selection: TemplateSelection): boolean {
  const tags = selection.tags ?? [];
  if (selection.key === "hit-points" || selection.key === "levels" || tags.includes("starting-equipment")) return false;
  if (tags.includes("profs") && !tags.includes("expertise")) return false;
  return !isSpellsKnown(selection.name);
}

/** True for the name of a choice of the spells known of a level, such as "Wizard Cantrips Known". */
const isSpellsKnown = (name: string) => /(Cantrips|Spells) Known$/.test(name);

/**
 * The function that is true for a name that is part of a feature of `features`: the name of a choice that starts with
 * the name of the feature, such as "Mystic Arcanum: Spell Level 6".
 */
const partOfFeature = (features: Set<string>) => (name: string) =>
  [...features].some((feature) => name !== feature && (name.startsWith(`${feature} `) || name.startsWith(`${feature}:`)));

/** The features of a built character, in the order traits, actions, bonus actions, reactions. */
const builtFeatures = (built: Built2014) => [...built.traits, ...built.actions, ...built["bonus-actions"], ...built.reactions];
const featureNames = (built: Built2014) => builtFeatures(built).map((f) => f.name);

/** The trial character of the class, built at each level from 1 to 20. It ends at a level that the engine refuses. */
function* trialLevels(input: ClassInput, key: string): Generator<Built2014> {
  const { engine: e, content } = input;
  let entity: StrictEntity | null = null;
  for (let level = 1; level <= 20; level++) {
    let built: Built2014;
    try {
      entity = entity === null ? trialCharacter(input, key) : (e.addLevel(entity, key, content) as StrictEntity);
      built = e.evaluate(entity, content).built as Built2014;
    } catch {
      return;
    }
    yield built;
  }
}

/**
 * The features table of the class with the key, one step for each level from 1 to 20; each step builds the trial
 * character once. The value at the end is the rows, one for each level with a feature. A level has:
 *
 * * the choices of the level in the template (isFeatureChoice), and at level 1 the choices of the class, such as
 *   Fighting Style. A choice whose name starts with the name of a feature of the class, such as "Mystic Arcanum: Spell
 *   Level 6", is part of that feature;
 * * the features that the built character has first at the level: its traits, actions, bonus actions and reactions;
 * * "Spellcasting", or "Pact Magic", at the first level with spell slots;
 * * "Extra Attack" at each level where the number of attacks goes up, "Extra Attack (2)" for the third attack, when the
 *   level has no feature of that name.
 *
 * A name is once in a level. A trial character that the engine refuses gives the rows up to that level. `each` gets
 * the built character of each level, for the level table.
 */
function* classFeatureSteps(input: ClassInput, key: string, each: (built: Built2014) => void): Generator<void, ClassFeatureRow[]> {
  const { content } = input;
  const option = templateClass(key, content);
  const levels = levelOptions(option);
  const rows: { level: number; choices: string[]; features: string[] }[] = [];
  const seen = new Set<string>();
  let attacks = 1;
  let casts = false;
  for (const built of trialLevels(input, key)) {
    const level = rows.length + 1;
    each(built);
    const choices = [...(level === 1 ? (option?.selections ?? []) : []), ...(levels[level - 1]?.selections ?? [])].filter(isFeatureChoice).map((s) => s.name);
    const features = featureNames(built).filter((name) => !seen.has(name));
    for (const name of features) seen.add(name);
    if (!casts && Object.keys(built["spell-slots"] ?? {}).length > 0) {
      casts = true;
      features.push(built["pact-magic?"] ? "Pact Magic" : "Spellcasting");
    }
    const n = built["number-of-attacks"] ?? 1;
    if (n > attacks && !features.some((name) => name.startsWith("Extra Attack"))) features.push(n === 2 ? "Extra Attack" : `Extra Attack (${n - 1})`);
    attacks = Math.max(attacks, n);
    rows.push({ level, choices, features });
    yield;
  }
  const partOf = partOfFeature(seen);
  const table = rows
    .map(({ level, choices, features }) => ({ level, names: [...new Set([...choices.filter((c) => !partOf(c)), ...features])] }))
    .filter((row) => row.names.length > 0);
  return table;
}

/** The subclass selection of the class with the key in the template: its key and its level. Null when the class has none. */
export function subclassChoice(classKey: string, content: Content): { key: string; level: number } | null {
  const subclass = subclassOf(templateClass(classKey, content));
  return subclass && { key: subclass.selection.key, level: subclass.level };
}

/** A heading of a level table. A `group` is the heading above some columns, such as "Spell slots per spell level". */
export type LevelColumn = string | { heading: string; group: string };

/** A level table: the columns, and a row for each level from 1 to 20 with a text for each column. A cell with no value is a dash. */
export interface LevelTable {
  columns: LevelColumn[];
  rows: string[][];
}

/** A level selection of a pack class (`:level-selections`): the key of the selection, the level that gives it, and the count. */
export interface LevelSelection {
  key: string;
  level: number;
  num: number;
}

/** The group heading of the spell slot columns. */
const SLOTS_GROUP = "Spell slots per spell level";

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n > 3 ? 0 : n]}`;
const countCell = (n: number | undefined) => (n ? String(n) : "—");

/**
 * The level table of a pack class (ORC-397, docs/design/compendium.md "The level table"), one step for each level: the
 * steps of classFeatureSteps, with no other build. Null when the engine refuses a level. The columns, in order:
 *
 * * Level and Proficiency bonus;
 * * Features: the row of the features table;
 * * Cantrips known and Spells known, when the class has these choices: the sum up to the level;
 * * a column for each level selection, with the name of the selection: the sum up to the level;
 * * a column for each feature whose uses change between the levels. Uses that come from an ability score are the same
 *   at each level of the trial character, so they have no column;
 * * a column for each spell level that the class gets, under one group heading.
 */
function* classTableSteps(input: ClassInput, key: string, selections: LevelSelection[]): Generator<void, LevelTable | null> {
  const builds: Built2014[] = [];
  const features = yield* classFeatureSteps(input, key, (built) => builds.push(built));
  if (builds.length < 20) return null;
  const choices = (level: number) =>
    levelOptions(templateClass(key, input.content))
      .slice(0, level)
      .flatMap((option) => option.selections ?? []);
  const columns: { column: LevelColumn; cell: (level: number) => string }[] = [
    { column: "Level", cell: ordinal },
    { column: "Proficiency bonus", cell: (level) => `+${builds[level - 1]["proficiency-bonus"]}` },
    { column: "Features", cell: (level) => features.find((row) => row.level === level)?.names.join(", ") ?? "—" },
  ];
  const add = (column: LevelColumn, value: (level: number) => number | undefined) => columns.push({ column, cell: (level) => countCell(value(level)) });
  for (const word of ["Cantrips", "Spells"]) {
    const known = (level: number) =>
      choices(level)
        .filter((s) => s.name.endsWith(`${word} Known`))
        .reduce((sum, s) => sum + (s.max ?? 0), 0);
    if (known(20) > 0) add(`${word} known`, known);
  }
  for (const type of new Set(selections.map((s) => s.key))) {
    const name = choices(20).find((s) => s.key === type)?.name ?? keyToName(type);
    add(name, (level) => selections.filter((s) => s.key === type && s.level <= level).reduce((sum, s) => sum + s.num, 0));
  }
  const uses = (level: number, name: string) => builtFeatures(builds[level - 1]).find((f) => f.name === name)?.frequency?.amount;
  for (const name of new Set(builds.flatMap((built) => builtFeatures(built).flatMap((f) => (f.frequency ? [f.name] : []))))) {
    const amounts = new Set(builds.flatMap((_, i) => uses(i + 1, name) ?? []));
    if (amounts.size > 1) add(name, (level) => uses(level, name));
  }
  const top = Math.max(0, ...builds.flatMap((built) => Object.keys(built["spell-slots"] ?? {}).map(Number)));
  for (let slot = 1; slot <= top; slot++) add({ heading: ordinal(slot), group: SLOTS_GROUP }, (level) => builds[level - 1]["spell-slots"]?.[slot]);
  return { columns: columns.map((c) => c.column), rows: builds.map((_, i) => columns.map((c) => c.cell(i + 1))) };
}

/** What the Compendium entry of a pack class takes from the engine: the proficiencies, and the level table. */
export interface ClassEntryParts {
  /** Saving throws, Armor and weapons, and Skills, each only when the class gives it. */
  proficiencies: DetailFact[];
  table: LevelTable | null;
}

const madeEntries = new WeakMap<Content, Map<string, ClassEntryParts>>();

/** The parts that classEntrySteps made already for the content and the class key; else undefined. */
export const knownClassEntry = (content: Content, key: string): ClassEntryParts | undefined => madeEntries.get(content)?.get(key);

/**
 * The parts of the Compendium entry of a pack class that need the engine, in steps: the proficiencies from one trial
 * character, then the level table. A class that the engine cannot build has no proficiencies and no table. The parts are kept
 * for the content, so a second visit has no wait.
 */
export function* classEntrySteps(input: ClassInput, key: string, selections: LevelSelection[]): Generator<void, ClassEntryParts> {
  let proficiencies: DetailFact[] = [];
  try {
    proficiencies = proficienciesOf(input, key);
  } catch {
    // No proficiencies.
  }
  yield;
  const parts = { proficiencies, table: yield* classTableSteps(input, key, selections) };
  const known = madeEntries.get(input.content) ?? new Map<string, ClassEntryParts>();
  madeEntries.set(input.content, known.set(key, parts));
  return parts;
}
