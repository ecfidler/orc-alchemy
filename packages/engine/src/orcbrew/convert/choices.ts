// The choices that a stored 2014 pack item gives, under the selection keys
// of the old engine (Contract C3), because saved characters hold them.
// Spec: docs/design/2014-engine.md ("`.orcbrew` pipeline, conflict
// settlement, and static validation"). The keys come from options.cljc of
// the fork.

import { nameToKey } from "../../core/template.ts";
import type { OriginChoiceSpec2014, OriginOptionPool2014 } from "../../format/srd51-schema.ts";
import { ABILITIES_2014, type Ability2014, type Skill2014 } from "../../rules2014/constants.ts";
import { ABILITY_CHOICE, collectionItems } from "../stored.ts";
import { asAbility, asKey, asSkill, countAt, intFrom, keysAt, mapAt, type PackItem, readAt, readValue } from "./item.ts";

type InnatePool = Extract<OriginOptionPool2014, { kind: "innate-spells" }>;

/** A choice of `count` options under the key of its name. */
function pick(name: string, count: number, tags: string[], optionPool: OriginOptionPool2014): OriginChoiceSpec2014 {
  return { selectionKey: nameToKey(name), name, min: count, max: count, tags, optionPool };
}

const skillChoice = (count: number, from?: Skill2014[]): OriginChoiceSpec2014 => ({
  ...pick("Skill Proficiency", count, ["profs", "skill-profs"], { kind: "skills", ...(from ? { from } : {}) }),
  multiselect: true,
});

/** A choice of languages. The picks of each source are in one place of the character. */
export const languageChoice = (count: number, from?: string[]): OriginChoiceSpec2014 => ({
  ...pick("Languages", count, ["language-profs", "profs"], { kind: "languages", ...(from ? { from } : {}) }),
  multiselect: true,
  ref: ["languages"],
});

/** The skill choice at `~:profs ~:skill-options`, or none. A background offers each key, and other items only those that are on. */
export function skillChoices(item: PackItem, which: "on" | "all"): OriginChoiceSpec2014[] {
  const path = ["~:profs", "~:skill-options"];
  const count = countAt(item, path);
  const options = mapAt(item, [...path, "~:options"]);
  if (options["~:any"]) return count > 0 ? [skillChoice(count)] : [];
  const skills = keysAt(item, [...path, "~:options"], which, "a skill", asSkill);
  return skills.length > 0 && count > 0 ? [skillChoice(count, skills)] : [];
}

/** A key that an old version of the app wrote with an error. */
const LANGUAGE_CORRECTIONS: Readonly<Record<string, string>> = { primoridial: "primordial" };

/** The language choice at `~:profs ~:language-options`, or none. The old engine offers each key, also one that is off. */
export function languageChoices(item: PackItem): OriginChoiceSpec2014[] {
  const path = ["~:profs", "~:language-options"];
  if (Object.keys(mapAt(item, path)).length === 0) return [];
  const count = countAt(item, path);
  if (count === 0) return [];
  if (mapAt(item, [...path, "~:options"])["~:any"]) return [languageChoice(count)];
  const languages = keysAt(item, [...path, "~:options"], "all", "a language key", asKey).filter((key) => key !== "any");
  return languages.length > 0 ? [languageChoice(count, [...new Set(languages.map((key) => LANGUAGE_CORRECTIONS[key] ?? key))])] : [];
}

/** The weapon choice of a race. */
export const raceWeaponChoice = (count: number, from?: string[]): OriginChoiceSpec2014 => ({
  ...pick("Weapon Proficiency", count, ["profs"], { kind: "weapons", ...(from ? { from } : {}) }),
  multiselect: true,
});

/** The weapon choice of a feat, whose options have the keys of the weapon names. */
export const featWeaponChoice = (count: number): OriginChoiceSpec2014 =>
  pick("Weapon Proficiency", count, ["weapon-profs", "profs"], { kind: "weapons", keyedByName: true });

/** The increase of one ability by 1, from two or more. */
export const abilityChoice = (from: Ability2014[], savingThrow: boolean): OriginChoiceSpec2014 => ({
  selectionKey: "asi",
  name: "Ability Score Improvement",
  min: 1,
  max: 1,
  multiselect: true,
  tags: ["ability-scores"],
  optionPool: { kind: "asi", from, ...(savingThrow ? { savingThrow } : {}) },
});

/**
 * The increases of +1 that the player places. `:points` is their number, `:each` is the most for one ability (1 without
 * a value), and `:from` is the abilities (each one that the item does not increase, without a value).
 */
export function placedIncreases(item: PackItem, fixed: readonly Ability2014[]): OriginChoiceSpec2014[] {
  const points = readAt(item, [ABILITY_CHOICE, "~:points"], "a number of increases", intFrom(1));
  if (points === undefined) return [];
  const each = readAt(item, [ABILITY_CHOICE, "~:each"], "a number of increases", intFrom(1)) ?? 1;
  const named = (readAt(item, [ABILITY_CHOICE, "~:from"], "a set", collectionItems) ?? []).flatMap(
    (entry, i) => readValue(item, [ABILITY_CHOICE, "~:from", i], entry, "an ability", asAbility) ?? [],
  );
  const from = named.length > 0 ? [...new Set(named)] : ABILITIES_2014.filter((ability) => !fixed.includes(ability));
  // It asks for no more increases than the abilities can take.
  const count = Math.min(points, each * from.length);
  if (count === 0) return [];
  const choice = { ...abilityChoice(from, false), min: count, max: count };
  return each === 1 ? [choice] : [{ ...choice, allowDuplicates: true, optionPool: { kind: "asi", from, each } }];
}

/** One choice of a skill or a tool. `index` starts at 1. */
export const skillOrToolChoice = (index: number): OriginChoiceSpec2014 => ({
  selectionKey: `skill-tool-${index}`,
  name: `Skill/Tool ${index}`,
  min: 1,
  max: 1,
  tags: ["profs"],
  options: [
    { key: "skill", name: "Skill", choices: [skillChoice(1)] },
    { key: "tool", name: "Tool", choices: [pick("Tool Proficiency", 1, ["tool-profs", "profs"], { kind: "tools" })] },
  ],
});

const TOOL_GROUPS = {
  "artisans-tool": { name: "Artisans Tools", category: "artisans-tools" },
  "musical-instrument": { name: "Musical Instruments", category: "musical-instrument" },
  "gaming-set": { name: "Gaming Set", category: "gaming-set" },
} as const;

/** The key of a group of tools, which a tool choice can have in place of a tool. */
export const isToolGroup = (key: string): key is keyof typeof TOOL_GROUPS => Object.hasOwn(TOOL_GROUPS, key);

function toolGroupChoice(group: keyof typeof TOOL_GROUPS, count: number, classKey?: string): OriginChoiceSpec2014 {
  const { name, category } = TOOL_GROUPS[group];
  const choice = pick(`Tool Proficiency: ${name}`, count, ["tool-profs", "profs"], { kind: "tools", categories: [category] });
  // The old engine puts the keyword of the group in the key, with its colon.
  return classKey === undefined ? choice : { ...choice, selectionKey: `${classKey}--:${nameToKey(name)}` };
}

/** The tool choice of an item: from one group, or one of the tools and groups. The choice of a class has a key of its own. */
export function toolChoice(tools: readonly { key: string; name: string; count: number }[], classKey?: string): OriginChoiceSpec2014 {
  const [first] = tools;
  if (tools.length === 1 && isToolGroup(first.key)) return toolGroupChoice(first.key, first.count, classKey);
  return {
    selectionKey: classKey ?? "tool-proficiencies",
    name: "Tool Proficiencies",
    min: 1,
    max: 1,
    tags: ["profs", "tool-profs"],
    options: tools.map(({ key, name, count }) =>
      isToolGroup(key)
        ? { key: nameToKey(TOOL_GROUPS[key].name), name: TOOL_GROUPS[key].name, choices: [toolGroupChoice(key, count, classKey)] }
        : { key, name, toolProficiencies: [key] },
    ),
  };
}

/** The classes of the spell feats, with their spellcasting abilities. */
const SPELL_CLASSES: readonly (readonly [key: string, name: string, ability: Ability2014])[] = [
  ["bard", "Bard", "cha"],
  ["cleric", "Cleric", "wis"],
  ["druid", "Druid", "wis"],
  ["sorcerer", "Sorcerer", "cha"],
  ["warlock", "Warlock", "cha"],
  ["wizard", "Wizard", "int"],
];

function spellClassChoice(name: string, choicesOf: (pool: InnatePool) => OriginChoiceSpec2014[]): OriginChoiceSpec2014 {
  const options = SPELL_CLASSES.map(([key, className, ability]) => ({
    key,
    name: className,
    choices: choicesOf({ kind: "innate-spells", classKey: key, ability }),
  }));
  return { selectionKey: nameToKey(name), name, min: 1, max: 1, tags: ["spells"], options };
}

/** Two cantrips and a level 1 spell of one class. */
export const magicInitiateChoice = (): OriginChoiceSpec2014 =>
  spellClassChoice("Spell Class", (pool) => [
    pick("Cantrip", 2, ["spells"], { ...pool, exactLevel: 0 }),
    pick("Level 1 Spell", 1, ["spells"], { ...pool, exactLevel: 1 }),
  ]);

/** Two level 1 rituals of one class, and any number of others. */
export const ritualCasterChoice = (): OriginChoiceSpec2014 =>
  spellClassChoice("Ritual Caster: Spell Class", (pool) => {
    const rituals: InnatePool = { ...pool, ritualOnly: true, castNote: "Ritual Only" };
    return [
      pick("Level 1 Ritual Spells", 2, ["spells"], { ...rituals, exactLevel: 1 }),
      { ...pick("Additional Ritual Spells", 0, ["spells"], rituals), max: null, multiselect: true },
    ];
  });

/** A cantrip with an attack roll of one class. */
export const spellSniperChoice = (): OriginChoiceSpec2014 =>
  spellClassChoice("Spell Sniper: Spell Class", (pool) => [pick("Attack Cantrip", 1, ["spells"], { ...pool, exactLevel: 0, attackRoll: true })]);
