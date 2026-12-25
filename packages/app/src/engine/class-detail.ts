// What the modal of a class and the dialog of a subclass show (ORC-349, ORC-350, docs/design/character-builder.md "The
// class cards" and "Choices"): the description, the facts (the hit die, the saving throws, the armor and weapons, the
// skill picks, the subclass with its level) and the features table by level. All of it comes from the records of the
// engine, so an SRD class and a pack class have the same rules.

import type { ContentType } from "./engine.ts";
import { type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";
import { countWord, type DetailFact, type OptionDetail } from "./origin-detail.ts";
import { listText } from "./selection-control.ts";
import { ABILITIES, ABILITY_NAMES, capitalized, keyToName, SKILLS } from "./sheet-text.ts";

/** The content type of the classes. */
export const CLASS_TYPE: ContentType = "orcpub.dnd.e5/classes";

/** The content type of the subclasses. */
export const SUBCLASS_TYPE: ContentType = "orcpub.dnd.e5/subclasses";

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

/** The features that a class gets at one level: the row of the features table. */
export interface ClassFeatureRow {
  level: number;
  names: string[];
}

const ARMOR = ["light", "medium", "heavy"];
const WEAPON_GROUPS = ["simple", "martial"];

/**
 * The armor and weapons as one text: "All armor, shields; simple and martial weapons", "Light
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

const classRecord = (key: string, options: EvaluateOptions2014) => engine2014().getRecord("classes", key, options);

type ClassRecord = NonNullable<ReturnType<typeof classRecord>>;

/** The skill choice of a class: "Two of Athletics, History", or "Three of your choice" when it has all the skills. Null with none. */
function skillText({ skillChoices }: ClassRecord, options: EvaluateOptions2014): string | null {
  if (skillChoices === undefined || skillChoices.choose <= 0) return null;
  const { choose, from } = skillChoices;
  if (from === undefined || from.length >= SKILLS.length) return `${countWord(choose)} of your choice`;
  const names = from.map((key) => engine2014().getRecord("skills", key, options)?.name ?? keyToName(key));
  return `${countWord(choose)} of ${names.sort((a, b) => a.localeCompare(b)).join(", ")}`;
}

/** The subclass choice of a class and its level: "Martial Archetype, at level 3". Null when it has none. */
const subclassText = ({ subclassTitle, subclassLevel }: ClassRecord) => (subclassTitle && subclassLevel ? `${subclassTitle}, at level ${subclassLevel}` : null);

/**
 * The description and the facts of the class with the key: Hit die, Saving throws, "Armor, weapons", Skills and
 * Subclass, each only when the class gives it. `description` is the help of the record of a pack class, or else the SRD
 * sentence. The detail has no traits: the features table has them. Null when no content has the class.
 */
export function classFacts(key: string, options: EvaluateOptions2014, description?: string): OptionDetail | null {
  const record = classRecord(key, options);
  if (record === undefined) return null;
  const { hitDie, savingThrowProficiencies = [], armorProficiencies = [], weaponProficiencies = [], levelMechanics = [] } = record;
  // A pack class can give its armor and weapons at level 1.
  const first = levelMechanics.flatMap(({ level, mechanics }) => (level === 1 ? [mechanics] : []));
  const armor = [...armorProficiencies, ...first.flatMap((mechanics) => mechanics.armorProficiencies ?? [])];
  const weapons = [...weaponProficiencies, ...first.flatMap((mechanics) => mechanics.weaponProficiencies ?? [])];
  const saves = ABILITIES.filter((a) => savingThrowProficiencies.includes(a)).map((a) => ABILITY_NAMES[a]);
  const facts = [
    { label: "Hit die", value: `d${hitDie}` },
    { label: "Saving throws", value: saves.join(", ") },
    { label: "Armor, weapons", value: armorWeaponsText(armor, weapons) },
    { label: "Skills", value: skillText(record, options) },
    { label: "Subclass", value: subclassText(record) },
  ].filter((fact): fact is DetailFact => Boolean(fact.value));
  return { description: (description ?? SRD_CLASS_DESCRIPTIONS[key] ?? "").trim(), facts, traits: [] };
}

/** The name of the choice of a class level with an Ability Score Improvement. The records have it as a feature at the first one only. */
const IMPROVEMENT = { choice: "Ability Score Improvement or Feat", feature: "Ability Score Improvement" };

type Named = { level: number; name: string };

/**
 * The rows of a features table: at each level the choices, and then the features. A choice whose name starts with the
 * name of a feature, such as "Mystic Arcanum: Spell Level 6", is part of that feature. A name is once in a level.
 */
function featureRows(choices: readonly Named[], features: readonly Named[]): ClassFeatureRow[] {
  const partOfFeature = (name: string) => features.some((f) => name !== f.name && (name.startsWith(`${f.name} `) || name.startsWith(`${f.name}:`)));
  const shown = [...choices.filter(({ name }) => !partOfFeature(name)), ...features];
  const levels = [...new Set(shown.map(({ level }) => level))].sort((a, b) => a - b);
  return levels.map((level) => ({ level, names: [...new Set(shown.filter((entry) => entry.level === level).map(({ name }) => name))] }));
}

/** A choice that a features table can have: not a skill or tool choice (but an expertise choice is one), and not the spells known of a level. */
const isFeatureChoice = ({ name, tags = [] }: { name: string; tags?: readonly string[] }) =>
  !(tags.includes("profs") && !tags.includes("expertise")) && !/(Cantrips|Spells) Known$/.test(name);

type Row = Pick<ClassRecord, "choices" | "features" | "levelEffects">;

/**
 * The choices and the features of the record of a class or a subclass, with "Extra Attack (2)" at the level of a third
 * attack. A choice has no name of the class in front: "Magical Secrets", not "Bard Magical Secrets".
 */
function namesOf({ choices = [], features = [], levelEffects = [] }: Row, className: string): { choices: Named[]; features: Named[] } {
  const attacks = levelEffects.flatMap(({ level, effects }) => {
    const count = effects.attacksPerAction ?? 0;
    return count < 2 ? [] : [{ level, name: count === 2 ? "Extra Attack" : `Extra Attack (${count - 1})` }];
  });
  const isKnown = ({ level, name }: Named) => features.some((feature) => feature.level === level && feature.name === name);
  const shown = features.map(({ level, name }) => ({ level, name }));
  // A choice that a feature of the level names in other words, such as "Skill Expertise" for Expertise, is that feature.
  const isNamed = ({ level, name }: Named) => shown.some((f) => f.level === level && (f.name.includes(name) || name.includes(f.name)));
  const named = choices
    .filter(isFeatureChoice)
    .map(({ level, name }) => ({ level, name: name.startsWith(`${className} `) ? name.slice(className.length + 1) : name }));
  return { choices: named.filter((choice) => !isNamed(choice)), features: [...shown, ...attacks.filter((a) => !isKnown(a))] };
}

/** The first level with spell slots of a class whose record does not say it. */
const FIRST_SPELL_LEVEL = { full: 1, half: 2, third: 3, pact: 1 };

/** The name of the spell feature of a class whose features do not have it, as in a pack. */
function spellFeature({ spellcasting, features = [] }: ClassRecord): Named[] {
  if (spellcasting === undefined || features.some(({ name }) => name === "Spellcasting" || name === "Pact Magic")) return [];
  const { progression, startLevel = FIRST_SPELL_LEVEL[progression] } = spellcasting;
  return [{ level: startLevel, name: progression === "pact" ? "Pact Magic" : "Spellcasting" }];
}

/** The features table of the class with the key: its choices, the subclass, the improvements and its features by level. [] when no content has the class. */
export function classFeatures(key: string, options: EvaluateOptions2014): ClassFeatureRow[] {
  const record = classRecord(key, options);
  if (record === undefined) return [];
  const { subclassTitle, subclassLevel, asiLevels = [] } = record;
  const { choices, features } = namesOf(record, record.name);
  return featureRows(
    [
      ...choices,
      ...(subclassTitle && subclassLevel ? [{ level: subclassLevel, name: subclassTitle }] : []),
      ...asiLevels.map((level) => ({ level, name: IMPROVEMENT.choice })),
    ],
    [...features.filter(({ name }) => name !== IMPROVEMENT.feature), ...spellFeature(record)],
  );
}

/** The features table of a subclass of a class: its choices and its features by level. [] when no content has the subclass. */
export function subclassFeatures(classKey: string, subclassKey: string, options: EvaluateOptions2014): ClassFeatureRow[] {
  const record = engine2014().getRecord("subclasses", subclassKey, options, classKey);
  if (record === undefined) return [];
  const { choices, features } = namesOf(record, classRecord(classKey, options)?.name ?? "");
  return featureRows(choices, features);
}

/** The description of a subclass: the help of the record of a pack subclass, or else the SRD sentence, or "". */
export const subclassDescription = (key: string, help?: string): string => (help ?? SRD_SUBCLASS_DESCRIPTIONS[key] ?? "").trim();
