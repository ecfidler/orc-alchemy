// What the modal of a class shows (ORC-349, docs/design/character-builder.md "The class cards"): the description, the
// facts (the hit die, the saving throws, the armor and weapons, the skill picks, the subclass with its level) and the
// features table by level.
//
// The engine's content list of the classes has only the key and the name of each class, and its template has the
// choices but not the features. So the facts and the features come from a trial character: a new character with the
// class, built with the character's content, at level 1 for the facts and at each level from 1 to 20 for the features.
// The same rules thus give the text of an SRD class and of a pack class. The description of a pack class is the help of
// its record; the engine has no description of an SRD class, so the app holds one sentence for each.

import type { Built2014, TemplateOption, TemplateSelection } from "@pubdoor/dmv";
import { levelOfKey, templateShape } from "./builder.ts";
import type { Content, ContentType, Engine, StrictEntity } from "./engine.ts";
import { addFirstClass, newCharacter } from "./new-character.ts";
import { countWord, type DetailFact, type OptionDetail } from "./origin-detail.ts";
import { listText } from "./selection-control.ts";
import { ABILITIES, ABILITY_NAMES, abilityOfKey, capitalized, keyToName, SKILLS } from "./sheet-text.ts";

/** The content type of the classes. */
export const CLASS_TYPE: ContentType = "orcpub.dnd.e5/classes";

/** One sentence about each SRD class, for the modal and the Compendium: the engine has no description of an SRD class. */
export const SRD_CLASS_DESCRIPTIONS: Record<string, string> = {
  barbarian: "A fierce warrior who can enter a battle rage.",
  bard: "A performer whose music holds magic and gives heart to allies.",
  cleric: "A priest who uses divine magic in the service of a god.",
  druid: "A priest of nature who takes the shapes of beasts.",
  fighter: "A master of weapons and armor.",
  monk: "A martial artist who uses the power of the body.",
  paladin: "A holy warrior bound to a sacred oath.",
  ranger: "A hunter who fights at the edge of the wild.",
  rogue: "A scoundrel who uses stealth and skill.",
  sorcerer: "A caster whose magic comes from a gift or a bloodline.",
  warlock: "A caster who made a pact with a being of great power.",
  wizard: "A scholar of magic who keeps spells in a book.",
};

/** One sentence about each SRD subclass, for the subclass dialog (ORC-350): the engine has no description of a subclass. */
const SRD_SUBCLASS_DESCRIPTIONS: Record<string, string> = {
  "path-of-the-berserker": "A barbarian whose rage is a frenzy of violence.",
  "college-of-lore": "A bard who collects knowledge and secrets from all sources.",
  "life-domain": "A cleric of the gods of life, who heals and protects.",
  "circle-of-the-land": "A druid who keeps the old rites of the land.",
  champion: "Raw physical power, made deadly by training.",
  "way-of-the-open-hand": "A monk who masters the martial arts of the open hand.",
  "oath-of-devotion": "A paladin bound to the ideals of justice, virtue and order.",
  hunter: "A ranger who learns the techniques to fight the threats of the wild.",
  thief: "A rogue who trains in stealth, theft and quick hands.",
  "draconic-bloodline": "A sorcerer whose magic comes from the blood of dragons.",
  "the-fiend": "A warlock who made a pact with a fiend of the lower planes.",
  "school-of-evocation": "A wizard who studies the magic that makes elemental effects.",
};

/** The content type of the subclasses. */
export const SUBCLASS_TYPE: ContentType = "orcpub.dnd.e5/subclasses";

/** The features that a class gets at one level: the row of the features table. */
export interface ClassFeatureRow {
  level: number;
  names: string[];
}

/** What the facts and the features read: the engine and the content that the character builds against. */
export interface ClassInput {
  engine: Engine;
  content: Content;
}

/** The option of the class with the key in the template of the content, with its choices; undefined for no such class. */
const templateClass = (key: string, content: Content): TemplateOption | undefined =>
  templateShape(content)
    .find((s) => s.key === "class")
    ?.options.find((o) => o.key === key);

/** The trial character: a new character with the class at level 1, with no race and no background. */
const trial = ({ engine: e, content }: ClassInput, key: string): StrictEntity => addFirstClass(e, newCharacter(e), key, content);

const ARMOR = ["light", "medium", "heavy"];
const WEAPON_GROUPS = ["simple", "martial"];

/**
 * The armor and weapons of a built character as one text: "All armor, shields; simple and martial weapons", "Light
 * armor; simple weapons, Crossbow Hand, Longsword". "No armor" when it has none.
 */
export function armorWeaponsText(armorProfs: string[], weaponProfs: string[]): string {
  const armor = ARMOR.filter((a) => armorProfs.includes(a));
  const armorParts = [
    ...(armor.length === ARMOR.length ? ["all armor"] : armor.length > 0 ? [`${listText(armor)} armor`] : []),
    ...(armorProfs.includes("shields") ? ["shields"] : []),
  ];
  const groups = WEAPON_GROUPS.filter((g) => weaponProfs.includes(g));
  const weapons = [...(groups.length > 0 ? [`${listText(groups)} weapons`] : []), ...weaponProfs.filter((w) => !WEAPON_GROUPS.includes(w)).map(keyToName)];
  return capitalized([armorParts.length > 0 ? armorParts.join(", ") : "no armor", ...(weapons.length > 0 ? [weapons.join(", ")] : [])].join("; "));
}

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

/** The subclass of a class option and the level of its choice: "Martial Archetype, at level 3". Null when it has none. */
function subclassText(option: TemplateOption | undefined): string | null {
  const subclass = subclassOf(option);
  return subclass && `${subclass.selection.name}, at level ${subclass.level}`;
}

/**
 * The description and the facts of the class with the key, from a trial character at level 1 (one build): Hit die,
 * Saving throws, "Armor, weapons", Skills and Subclass, each only when the class gives it. `description` is the help
 * of the record of a pack class, or else the SRD sentence. The detail has no traits: the features table has them.
 */
export function classFacts(input: ClassInput, key: string, description?: string): OptionDetail {
  const built = input.engine.evaluate(trial(input, key), input.content).built as Built2014;
  const option = templateClass(key, input.content);
  const facts: DetailFact[] = [];
  const add = (label: string, value: string | null) => {
    if (value !== null && value !== "") facts.push({ label, value });
  };
  const die = built.levels?.[key]?.["hit-die"];
  add("Hit die", die ? `d${die}` : null);
  const saves = new Set((built["saving-throws"] ?? []).map(abilityOfKey));
  add(
    "Saving throws",
    ABILITIES.filter((a) => saves.has(a))
      .map((a) => ABILITY_NAMES[a])
      .join(", "),
  );
  add("Armor, weapons", armorWeaponsText(built["armor-profs"] ?? [], built["weapon-profs"] ?? []));
  add("Skills", skillText(option));
  add("Subclass", subclassText(option));
  return { description: (description ?? SRD_CLASS_DESCRIPTIONS[key] ?? "").trim(), facts, traits: [] };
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
      entity = entity === null ? trial(input, key) : (e.addLevel(entity, key, content) as StrictEntity);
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
export function* classFeatureSteps(input: ClassInput, key: string, each?: (built: Built2014) => void): Generator<void, ClassFeatureRow[]> {
  const { content } = input;
  const option = templateClass(key, content);
  const levels = levelOptions(option);
  const rows: { level: number; choices: string[]; features: string[] }[] = [];
  const seen = new Set<string>();
  let attacks = 1;
  let casts = false;
  for (const built of trialLevels(input, key)) {
    const level = rows.length + 1;
    each?.(built);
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
  const known = madeTables.get(content) ?? new Map<string, ClassFeatureRow[]>();
  madeTables.set(content, known.set(key, table));
  return table;
}

/** The features tables that classFeatureSteps made, by the content and the class key. */
const madeTables = new WeakMap<Content, Map<string, ClassFeatureRow[]>>();

/** The features table of the class with the key for the content, when classFeatureSteps made it already; else undefined. */
export const knownClassFeatures = (content: Content, key: string): ClassFeatureRow[] | undefined => madeTables.get(content)?.get(key);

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
export const SLOTS_GROUP = "Spell slots per spell level";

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

/** The proficiencies of the Compendium entry, by the labels of classFacts. */
const PROFICIENCY_LABELS: Record<string, string> = { "Saving throws": "Saving throws", "Armor, weapons": "Armor and weapons", Skills: "Skills" };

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
    proficiencies = classFacts(input, key).facts.flatMap(({ label, value }) =>
      label in PROFICIENCY_LABELS && value !== "No armor" ? [{ label: PROFICIENCY_LABELS[label], value }] : [],
    );
  } catch {
    // No proficiencies.
  }
  yield;
  const parts = { proficiencies, table: yield* classTableSteps(input, key, selections) };
  const known = madeEntries.get(input.content) ?? new Map<string, ClassEntryParts>();
  madeEntries.set(input.content, known.set(key, parts));
  return parts;
}

/** The features tables that subclassFeatureSteps made, by the content and "{class}/{subclass}". */
const madeSubclassTables = new WeakMap<Content, Map<string, ClassFeatureRow[]>>();

/** The features table of the subclass for the content, when subclassFeatureSteps made it already; else undefined. */
export const knownSubclassFeatures = (content: Content, classKey: string, subclassKey: string): ClassFeatureRow[] | undefined =>
  madeSubclassTables.get(content)?.get(`${classKey}/${subclassKey}`);

/**
 * The features table of a subclass for the subclass dialog (ORC-350), one step for each build: first the features
 * table of the class (classFeatureSteps), when it is not made, and then a trial character with the class and the
 * subclass, at each level from the level of the subclass choice to 20. A level has the features that the trial
 * character has first at the level and that the class does not give (no name of the features table of the class), and
 * the choices that the subclass opens first at the level, such as Hunter's Prey. A choice whose name starts with the
 * name of a feature is part of it, as in the table of the class. A trial character that the engine refuses gives the
 * rows up to that level.
 */
export function* subclassFeatureSteps(input: ClassInput, classKey: string, subclassKey: string): Generator<void, ClassFeatureRow[]> {
  const { engine: e, content } = input;
  const known = knownSubclassFeatures(content, classKey, subclassKey);
  if (known !== undefined) return known;
  const classTable = knownClassFeatures(content, classKey) ?? (yield* classFeatureSteps(input, classKey));
  const classNames = new Set(classTable.flatMap((row) => row.names));
  const choice = subclassChoice(classKey, content);
  const rows: { level: number; choices: string[]; features: string[] }[] = [];
  const seen = new Set<string>();
  const seenChoices = new Set<string>();
  if (choice !== null) {
    let entity: StrictEntity | null = null;
    for (let level = 1; level <= 20; level++) {
      let result: ReturnType<Engine["evaluate"]>;
      try {
        entity = entity === null ? trial(input, classKey) : (e.addLevel(entity, classKey, content) as StrictEntity);
        if (level < choice.level) continue;
        if (level === choice.level)
          entity = e.select(entity, ["class", classKey, "levels", `level-${level}`, choice.key], subclassKey, content) as StrictEntity;
        result = e.evaluate(entity, content);
      } catch {
        break;
      }
      const under = ["class", classKey, "levels", `level-${choice.level}`, choice.key, subclassKey].join("/");
      const choices = result.selections
        .filter((s) => s.path.join("/").startsWith(`${under}/`) && !seenChoices.has(s.path.join("/")))
        .filter((s) => s.key !== "hit-points" && !isSpellsKnown(s.name));
      for (const s of choices) seenChoices.add(s.path.join("/"));
      const features = featureNames(result.built as Built2014).filter((name) => !seen.has(name) && !classNames.has(name));
      for (const name of features) seen.add(name);
      rows.push({ level, choices: choices.map((s) => s.name), features });
      yield;
    }
  }
  const partOf = partOfFeature(seen);
  const table = rows
    .map(({ level, choices, features }) => ({ level, names: [...new Set([...choices.filter((c) => !partOf(c) && !seen.has(c)), ...features])] }))
    .filter((row) => row.names.length > 0);
  const made = madeSubclassTables.get(content) ?? new Map<string, ClassFeatureRow[]>();
  madeSubclassTables.set(content, made.set(`${classKey}/${subclassKey}`, table));
  return table;
}

/** The description of a subclass: the help of the record of a pack subclass, or else the SRD sentence, or "". */
export const subclassDescription = (key: string, help?: string): string => (help ?? SRD_SUBCLASS_DESCRIPTIONS[key] ?? "").trim();
