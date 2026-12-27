// What the detail panel of the Background and Race steps shows for an option (ORC-347, ORC-348,
// docs/design/character-builder.md "The list and the panel"): the description, the facts in a definition list, and the
// features or the traits. For a background, the facts are the skills, the languages, the tools and the equipment. For a
// race, they are the ability scores, the size and speed, the languages, the proficiencies, and the one subrace of a race
// with one. All of it comes from the record of the option in the engine, of the SRD, of a content pack or of the
// character's custom content.

import { isStoredMap, untag } from "@orc-alchemy/engine/2014/stored";
import { type Block, blocksText, plainName } from "../compendium/markdown-blocks.ts";
import { type EvaluateOptions2014, engine2014 } from "./engine-2014.ts";
import { soleSubraceOf, subracesOf } from "./race-step.ts";
import { listText } from "./selection-control.ts";
import type { Ability } from "./sheet.ts";
import { ABILITIES, ABILITY_NAMES, keyToName } from "./sheet-text.ts";

/** One fact of the panel, a row of its definition list: "Skills", "Insight, Religion". */
export interface DetailFact {
  label: string;
  value: string;
}

/** One trait or feature of the panel: its name in bold, then its text. */
export interface DetailTrait {
  name: string;
  text: string;
}

/** One row of the subrace table of a race (ORC-435): the name, the ability score increases, and the names of what it gives. */
export interface SubraceRow {
  key: string;
  name: string;
  /** The ability score increases, such as "Charisma +2". */
  abilities: string[];
  /** The names of the traits, and "Spells: …" for the spells that the subrace gives. */
  traits: string[];
}

/** The content of the detail panel of an option, under its name and its pack. */
export interface OptionDetail {
  description: string;
  facts: DetailFact[];
  traits: DetailTrait[];
  /** The subrace table of a race with more than one subrace (ORC-435). Absent for a background and for another race. */
  subraces?: SubraceRow[];
}

type Rules = ReturnType<typeof engine2014>;
type RaceRecord = NonNullable<ReturnType<typeof raceRecord>>;
type SubraceRecord = ReturnType<typeof subraceRecords>[number];
type BackgroundRecord = NonNullable<ReturnType<typeof backgroundRecord>>;
type Choice = NonNullable<RaceRecord["choices"]>[number];
type Spell = NonNullable<RaceRecord["innateSpells"]>[number];
type BreathWeapon = NonNullable<RaceRecord["breathWeapon"]>;

const raceRecord = (key: string, options: EvaluateOptions2014) => engine2014().getRecord("races", key, options);
const backgroundRecord = (key: string, options: EvaluateOptions2014) => engine2014().getRecord("backgrounds", key, options);

/** The records of the subraces that a player can pick for the race. */
function subraceRecords(race: string, options: EvaluateOptions2014) {
  const { listRecords } = engine2014();
  const keys = new Set(subracesOf(race, options).map(({ key }) => key));
  const races = [race, raceRecord(race, options)?.copyOf];
  return listRecords("subraces", options).flatMap(({ key, record }) => (keys.has(key) && races.includes(record.raceKey) ? [record] : []));
}

/** The value with the Transit keyword marks taken off: each key of each map at any depth, and each keyword value. A pack item has its keys as "~:name". */
export function plainRecord(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plainRecord);
  if (isStoredMap(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [untag(k), plainRecord(v)]));
  return typeof value === "string" ? untag(value) : value;
}

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** A count as a word with a capital letter, "Two"; a count above ten as its digits. */
export const countWord = (n: number) => WORDS[n] ?? String(n);

/** The words, one and many, of each "Any …" tool choice, by the key that the background form stores (BackgroundForm.tsx). */
export const TOOL_CHOICES: Record<string, [one: string, many: string]> = {
  "artisans-tool": ["artisan's tool", "artisan's tools"],
  "musical-instrument": ["musical instrument", "musical instruments"],
  "gaming-set": ["gaming set", "gaming sets"],
};
/** The words of a category of tools of the engine. */
const toolWords = (category: string): [one: string, many: string] => {
  const name = keyToName(category).toLowerCase();
  return TOOL_CHOICES[category === "artisans-tools" ? "artisans-tool" : category] ?? [name, name];
};

type NameType = Parameters<Rules["findRecord2014"]>[1];
const NAME_TYPES: Record<"skill" | "tool" | "language" | "item" | "spell", readonly NameType[]> = {
  skill: ["skills"],
  tool: ["tools", "equipment"],
  language: ["languages"],
  item: ["weapons", "armor", "tools", "equipment", "treasure", "magicItems"],
  spell: ["spells"],
};
type NameOf = (kind: keyof typeof NAME_TYPES, key: string) => string;

/** The function that gives the name of a key: that of its record, or else a name made from the key, "Clothes Common". */
function namesOf(options: EvaluateOptions2014): NameOf {
  const { contentFor2014, findRecord2014 } = engine2014();
  const content = contentFor2014(options);
  return (kind, key) => {
    for (const type of NAME_TYPES[kind]) {
      const record = findRecord2014(content, type, key);
      if (record !== undefined && "name" in record) return record.name;
    }
    return keyToName(key);
  };
}

/** The names in the order of the alphabet. */
const sorted = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b));

/** The facts, without those that have no part. The parts of a value have a ";" between them. */
const factsOf = (facts: [label: string, parts: string[]][]): DetailFact[] =>
  facts.flatMap(([label, parts]) => (parts.length > 0 ? [{ label, value: parts.join("; ") }] : []));

/** The fixed names as one part of a fact, or no part. */
const fixed = (names: string[]) => (names.length > 0 ? [names.join(", ")] : []);

/** The description of a record: the text of a pack, or the SRD text. */
const descriptionOf = ({ description, blocks }: { description?: string; blocks?: readonly Block[] }) => (description ?? blocksText(blocks ?? [])).trim();

/** A choice of more options than this has no list of them. */
const MOST_OPTIONS = 6;

/** The keys that a choice of a kind has when it is a short list. */
function shortList({ optionPool: pool }: Choice, most = MOST_OPTIONS): readonly string[] | undefined {
  const keys = pool === undefined ? undefined : pool.kind === "tools" ? pool.keys : "from" in pool ? pool.from : undefined;
  return keys !== undefined && keys.length <= most ? keys : undefined;
}

/** A choice of the player: "One of Dwarvish, Elvish", "One artisan's tool of your choice" or "Two of your choice". */
function choiceText(choice: Choice, kind: "skill" | "tool" | "language" | "spell", nameOf: NameOf): string {
  const n = choice.max ?? choice.min ?? 1;
  const keys = shortList(choice);
  if (keys !== undefined) return `${countWord(n)} of ${sorted(keys.map((key) => nameOf(kind, key))).join(", ")}`;
  const { optionPool: pool } = choice;
  if (pool?.kind === "tools" && pool.categories?.length === 1) return `${countWord(n)} ${toolWords(pool.categories[0])[n === 1 ? 0 : 1]} of your choice`;
  return `${countWord(n)} of your choice`;
}

/** The parts of a fact of proficiencies: the fixed ones, then each choice of the pool. */
function proficiencyParts(kind: "skill" | "tool" | "language", keys: readonly string[], choices: readonly Choice[], nameOf: NameOf): string[] {
  const own = choices.filter(({ optionPool }) => optionPool?.kind === `${kind}s`);
  return [...fixed(sorted([...new Set(keys)].map((key) => nameOf(kind, key)))), ...own.map((choice) => choiceText(choice, kind, nameOf))];
}

/** The text of a feature: the full SRD text of the trait with its name, or else the text of the feature. */
function featureText({ name, text }: { name: string; text: string }, srd: readonly { name: string; text: readonly Block[] }[]): DetailTrait {
  const trait = srd.find((other) => plainName(other.name) === plainName(name));
  return { name, text: trait ? blocksText(trait.text) : text.trim() };
}

/** The item with its count when it is more than one: "Incense (5)". */
const counted = (name: string, n = 1) => (n > 1 ? `${name} (${n})` : name);

const EQUIPMENT_PREFIX = /^Starting Equipment: /;

/** The equipment of a background: its items, each of its equipment choices as its options with "or", and its coins. */
function equipmentParts({ fixedStartingEquipment = [], startingEquipmentChoices = [], coins = {} }: BackgroundRecord, nameOf: NameOf): string[] {
  const choices = startingEquipmentChoices.map(({ name, options = [] }) =>
    options.length > 0 ? options.map((option) => option.name).join(" or ") : name.replace(EQUIPMENT_PREFIX, ""),
  );
  const money = Object.entries(coins).flatMap(([coin, n]) => (n ? [`${n} ${coin}`] : []));
  return fixed([...fixedStartingEquipment.map(({ key, quantity }) => counted(nameOf("item", key), quantity)), ...choices, ...money]);
}

/**
 * The detail of the background with the key: its description, the facts Skills, Languages, Tools and Equipment, each
 * only when the background gives it, and its features. Null when no content has the background.
 */
export function backgroundDetail(key: string, options: EvaluateOptions2014): OptionDetail | null {
  const record = backgroundRecord(key, options);
  if (record === undefined) return null;
  const nameOf = namesOf(options);
  const { skillProficiencies = [], languages = [], toolProficiencies = [], choices = [], feature, features = [] } = record;
  return {
    description: descriptionOf(record),
    facts: factsOf([
      ["Skills", proficiencyParts("skill", skillProficiencies, choices, nameOf)],
      ["Languages", proficiencyParts("language", languages, choices, nameOf)],
      ["Tools", proficiencyParts("tool", toolProficiencies, choices, nameOf)],
      ["Equipment", equipmentParts(record, nameOf)],
    ]),
    traits: [...(feature ? [{ name: feature.name, text: blocksText(feature.text) }] : []), ...features.map((other) => featureText(other, []))],
  };
}

/** The ability score increases, the largest first, then in the order of the abilities: "Charisma +2", "Intelligence +1". */
function abilityTexts(increases: RaceRecord["abilityIncreases"] = []): string[] {
  const amounts = new Map<Ability, number>();
  for (const { ability, amount } of increases) amounts.set(ability, (amounts.get(ability) ?? 0) + amount);
  return ABILITIES.flatMap((ability) => {
    const amount = amounts.get(ability) ?? 0;
    return amount === 0 ? [] : [{ ability, amount }];
  })
    .sort((a, b) => b.amount - a.amount)
    .map(({ ability, amount }) => `${ABILITY_NAMES[ability]} ${amount > 0 ? "+" : ""}${amount}`);
}

type AbilityPool = Extract<NonNullable<Choice["optionPool"]>, { kind: "asi" }>;

/** The ways to place `count` increases of +1 on `abilities` abilities, at most two on each: "+2 and +1, or three +1". */
function splitsText(count: number, abilities: number): string {
  const times = (n: number, amount: string) => (n === 0 ? [] : [n === 1 ? amount : `${countWord(n).toLowerCase()} ${amount}`]);
  const splits: string[] = [];
  for (let twos = Math.floor(count / 2); twos >= 0 && count - twos <= abilities; twos--) {
    splits.push([...times(twos, "+2"), ...times(count - 2 * twos, "+1")].join(" and "));
  }
  return splits.length < 2 ? splits.join() : `${splits.slice(0, -1).join(", ")}, or ${splits.at(-1)}`;
}

/** The increases that the player places: "+1 to two of your choice", or "+2 and +1, or three +1, of your choice". */
function increaseChoiceTexts(choices: readonly Choice[] = []): string[] {
  return choices.flatMap(({ optionPool: pool, max, min }) => {
    if (pool?.kind !== "asi") return [];
    const { amount = 1, each = 1, from = ABILITIES } = pool;
    const count = max ?? min ?? 1;
    if (each === 2) return `${splitsText(count, from.length)}, of your choice`;
    return each > 2 ? `${count} points of your choice, up to +${each} on one ability` : `+${amount} to ${countWord(count).toLowerCase()} of your choice`;
  });
}

/** The same as short text, for a list: "two others +1" when the choice does not offer each ability, "three +1", or "+2 and +1, or three +1". */
export function shortIncreaseChoice(count: number, { amount = 1, each = 1, from = [...ABILITIES] }: Omit<AbilityPool, "kind">): string {
  if (each === 2) return splitsText(count, from.length);
  if (each > 2) return `${count} points, up to +${each} on one ability`;
  const others = from.length === ABILITIES.length ? "" : count === 1 ? " other" : " others";
  return `${countWord(count).toLowerCase()}${others} +${amount}`;
}

/** True when the text has the words as a whole word, in any case: "Fire Bolt" in "cast fire bolt", not "Shield" in "shielding". */
const says = (text: string, words: string) => new RegExp(`\\b${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
const saysIn = (traits: readonly DetailTrait[], words: string) => traits.some(({ text }) => says(text, words));

const levelOf = ({ minLevel = 1 }: Spell) => minLevel;

/** "You get Hellish Rebuke at level 3 and Darkness at level 5." for the spells that a race gives after level 1. */
const unlockText = (spells: readonly Spell[], nameOf: NameOf) =>
  `You get ${listText(spells.map((s) => `${nameOf("spell", s.spell)} at level ${levelOf(s)}`))}.`;

/** The trait with the level of each spell that comes after level 1 and that its text names, when the text does not say the level. */
function withSpellLevels(trait: DetailTrait, spells: readonly Spell[], nameOf: NameOf): DetailTrait {
  const saysLevel = (level: number) => new RegExp(`\\b${level}(st|nd|rd|th)[ -]level|\\blevel ${level}\\b`, "i").test(trait.text);
  const later = spells.filter((s) => levelOf(s) > 1 && says(trait.text, nameOf("spell", s.spell)) && !saysLevel(levelOf(s)));
  return later.length > 0 ? { ...trait, text: `${trait.text} ${unlockText(later, nameOf)}` } : trait;
}

/** The trait "Spells" for the spells that no trait names; none without such a spell. */
function spellsTrait(spells: readonly Spell[], traits: readonly DetailTrait[], nameOf: NameOf): DetailTrait[] {
  const unnamed = unnamedSpells(spells, traits, nameOf);
  if (unnamed.length === 0) return [];
  const known = unnamed.filter((s) => levelOf(s) <= 1);
  const later = unnamed.filter((s) => levelOf(s) > 1);
  const abilities = [...new Set(unnamed.map(({ ability }) => ability))];
  const text = [
    ...(known.length > 0 ? [`You know ${listText(known.map((s) => nameOf("spell", s.spell)))}.`] : []),
    ...(later.length > 0 ? [unlockText(later, nameOf)] : []),
    ...(abilities.length === 1 ? [`${ABILITY_NAMES[abilities[0]]} is the spellcasting ability for these spells.`] : []),
  ];
  return [{ name: "Spells", text: text.join(" ") }];
}

const unnamedSpells = (spells: readonly Spell[], traits: readonly DetailTrait[], nameOf: NameOf) =>
  spells.filter(({ spell }) => !saysIn(traits, nameOf("spell", spell)));

/**
 * The text of a breath weapon, in our own words: the area, the saving throw and the damage type, and the damage by
 * level. For a string, the pick of the choice with that name gives the first three.
 */
function breathWeaponText(weapon: BreathWeapon | string): string {
  const spec = typeof weapon === "string" ? undefined : weapon;
  if (spec?.text) return spec.text;
  const { name, dcAbility, die, tiers } = engine2014().breathWeaponOf(spec);
  const [first, ...later] = tiers.map(({ from, value }) => ({ level: from, dice: `${value}d${die}` }));
  const scale = later.length > 0 ? ` The damage is ${listText(later.map(({ level, dice }) => `${dice} at level ${level}`))}.` : "";
  const dc = `DC 8 + your ${dcAbility.toUpperCase()} modifier + your proficiency bonus`;
  const use = `The ${name} takes an action. You can use it again after a short or long rest.`;
  if (spec === undefined)
    return (
      `Each creature in the area makes a saving throw, ${dc}. It takes ${first.dice} damage on a failed save, and half on a success.${scale} ` +
      `Your ${weapon} gives the area, the saving throw and the damage type. ${use}`
    );
  const { shape, size, width = 5 } = spec.area;
  const area = shape === "line" ? `a line ${width} ft. wide and ${size} ft. long` : `a ${size} ft. ${shape}`;
  return (
    `Each creature in ${area} makes a ${spec.save.toUpperCase()} saving throw, ${dc}. ` +
    `It takes ${first.dice} ${spec.damageType} damage on a failed save, and half on a success.${scale} ${use}`
  );
}

/** What a race or a subrace gives, as the traits and the facts read it. */
type Origin = Pick<RaceRecord | SubraceRecord, "features" | "traits" | "breathWeapon" | "resistances" | "hpPerLevel" | "innateSpells" | "choices">;

/** The breath weapon of the origins: the one of a record, or that of a choice whose each option gives one. */
function breathWeapons(origins: readonly Origin[]): DetailTrait[] {
  const { breathWeaponOf } = engine2014();
  const own = origins.flatMap(({ breathWeapon }) => (breathWeapon ? [{ name: breathWeaponOf(breathWeapon).name, text: breathWeaponText(breathWeapon) }] : []));
  const chosen = origins
    .flatMap(({ choices = [] }) => choices)
    .filter(({ options = [] }) => options.length > 0 && options.every(({ breathWeapon }) => breathWeapon));
  return [...own, ...chosen.map(({ name }) => ({ name: breathWeaponOf().name, text: breathWeaponText(name) }))];
}

/**
 * The traits of the origins: a race and its one subrace. First are the features of the records, and then, when no
 * feature has them:
 * - the breath weapon, in our own words, because the SRD text needs the table of the Draconic Ancestry, which the panel
 *   does not show;
 * - "Damage Resistance" for a choice whose each option gives a resistance, such as the Draconic Ancestry, and for a
 *   damage type that no text names together with "resist";
 * - "Hit Points" for hit points for each level;
 * - "Spells" for the spells that no text names.
 */
function originTraits(origins: readonly Origin[], darkvision: DetailTrait[], nameOf: NameOf): DetailTrait[] {
  const srd = origins.flatMap(({ traits = [] }) => traits);
  const spells = origins.flatMap(({ innateSpells = [] }) => innateSpells);
  const features = origins.flatMap(({ features = [] }) => features).map((feature) => withSpellLevels(featureText(feature, srd), spells, nameOf));
  const named = new Set(features.map(({ name }) => name));
  const listed = [...darkvision, ...features, ...breathWeapons(origins).filter(({ name }) => !named.has(name))];
  const resistanceText = srd.find(({ name }) => name === "Damage Resistance")?.text;
  const resistanceChoices = origins
    .flatMap(({ choices = [] }) => choices)
    .filter(({ options = [] }) => options.length > 0 && options.every(({ resistances = [] }) => resistances.length > 0));
  const resistances = origins
    .flatMap((origin) => origin.resistances ?? [])
    .filter((type) => !listed.some(({ text }) => says(text, type) && /resist/i.test(text)));
  const hitPoints = origins.reduce((sum, { hpPerLevel = 0 }) => sum + hpPerLevel, 0);
  return [
    ...listed,
    ...resistanceChoices.map(({ name }) => ({
      name: "Damage Resistance",
      text: resistanceText ? blocksText(resistanceText) : `You have resistance to the damage type of your ${name}.`,
    })),
    ...(resistances.length > 0 ? [{ name: "Damage Resistance", text: `You have resistance to ${listText([...new Set(resistances)])} damage.` }] : []),
    ...(hitPoints > 0 && !saysIn(listed, "hit point maximum")
      ? [{ name: "Hit Points", text: `Your hit point maximum increases by ${hitPoints} for each of your levels.` }]
      : []),
    ...spellsTrait(spells, listed, nameOf),
  ];
}

/** The trait Darkvision: the SRD text of a race of the SRD, or else a text with the distance. */
const darkvisionTrait = ({ darkvision, facts }: RaceRecord): DetailTrait[] =>
  darkvision ? [{ name: "Darkvision", text: facts?.darkvision ?? `You see in dim light within ${darkvision} feet as in bright light.` }] : [];

/** The names of the traits of a subrace, for its row. The SRD text of a subrace names more traits than its features. */
const subraceTraits = ({ traits, features = [] }: SubraceRecord): DetailTrait[] =>
  traits ? traits.map(({ name, text }) => ({ name, text: blocksText(text) })) : features.map((feature) => featureText(feature, []));

/** True when the subrace gives hit points for each level, and no trait names them. */
const hasUnnamedHitPoints = ({ hpPerLevel = 0 }: SubraceRecord, traits: DetailTrait[]) => hpPerLevel > 0 && !saysIn(traits, "hit point maximum");

/** The subrace table of a race (ORC-435): a row for each subrace that a player can pick, in the order of the names. [] for a race with fewer than two. */
function subraceRows(race: string, options: EvaluateOptions2014, nameOf: NameOf): SubraceRow[] {
  const subraces = subraceRecords(race, options);
  if (subraces.length < 2) return [];
  return [...subraces]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((record) => {
      const traits = subraceTraits(record);
      const spells = unnamedSpells(record.innateSpells ?? [], traits, nameOf);
      return {
        key: record.key,
        name: record.name,
        abilities: [...abilityTexts(record.abilityIncreases), ...increaseChoiceTexts(record.choices)],
        traits: [
          ...traits.map(({ name }) => name),
          ...(hasUnnamedHitPoints(record, traits) ? ["Hit Points"] : []),
          ...(spells.length > 0 ? [`Spells: ${spells.map(({ spell }) => nameOf("spell", spell)).join(", ")}`] : []),
        ],
      };
    });
}

const feet = (speed: number | undefined) => (speed ? [`${speed} ft.`] : []);

/**
 * The full text of a subrace of the race (ORC-435), which shows below the Subrace cards after its pick: its description,
 * the facts Ability scores, Speed and Darkvision, each only when the subrace gives it, and the traits with their text,
 * then "Hit Points" and "Spells" as in the row of the table. Null for a key that is not a subrace of the race.
 */
export function subraceDetail(race: string, key: string, options: EvaluateOptions2014): OptionDetail | null {
  const record = subraceRecords(race, options).find((other) => other.key === key);
  if (record === undefined) return null;
  const nameOf = namesOf(options);
  const traits = subraceTraits(record);
  return {
    description: descriptionOf(record),
    facts: factsOf([
      ["Ability scores", [...fixed(abilityTexts(record.abilityIncreases)), ...increaseChoiceTexts(record.choices)]],
      ["Speed", feet(record.speed)],
      ["Darkvision", feet(record.darkvision)],
    ]),
    traits: [
      ...traits,
      ...(hasUnnamedHitPoints(record, traits)
        ? [{ name: "Hit Points", text: `Your hit point maximum increases by ${record.hpPerLevel} for each of your levels.` }]
        : []),
      ...spellsTrait(record.innateSpells ?? [], traits, nameOf),
    ],
  };
}

/**
 * The detail of the race with the key: its description, the facts Ability scores, "Size, speed", Languages, Skills,
 * Tools, Weapons, Cantrip, Spells and Subrace, each only when the race gives it, and Darkvision and the traits. A choice
 * of the player shows after the fixed part: "Charisma +2; +1 to two of your choice". The Subrace fact is the one subrace
 * of a race with one, with its ability score increases: "Hill Dwarf: Wisdom +1". The choices, the proficiencies and the
 * traits of that subrace are those of the race, because the pick of the race picks it too. A race with more than one
 * subrace has the subrace table. Null when no content has the race.
 */
export function raceDetail(key: string, options: EvaluateOptions2014): OptionDetail | null {
  const record = raceRecord(key, options);
  if (record === undefined) return null;
  const nameOf = namesOf(options);
  const sole = soleSubraceOf(key, options);
  const subrace = sole === null ? undefined : subraceRecords(key, options).find((other) => other.key === sole.key);
  const origins = [record, ...(subrace ? [subrace] : [])];
  const choices = origins.flatMap((origin) => origin.choices ?? []);
  const spellChoices = choices.filter(({ optionPool }) => optionPool?.kind === "innate-spells");
  const isCantrip = ({ optionPool: pool }: Choice) =>
    pool?.kind === "innate-spells" && (pool.cantripsOnly === true || pool.maxLevel === 0 || pool.exactLevel === 0);
  const spellParts = (own: Choice[]) => own.map((choice) => choiceText(choice, "spell", nameOf));
  const { size, speed } = record;
  const weapons = [...new Set(origins.flatMap(({ weaponProficiencies = [] }) => weaponProficiencies))];
  const subraces = subraceRows(key, options, nameOf);
  const subraceAbilities = abilityTexts(subrace?.abilityIncreases).join(", ");
  return {
    description: descriptionOf(record),
    facts: factsOf([
      ["Ability scores", [...fixed(abilityTexts(record.abilityIncreases)), ...increaseChoiceTexts(choices)]],
      ["Size, speed", fixed([...(size ? [keyToName(size)] : []), ...feet(speed)])],
      [
        "Languages",
        proficiencyParts(
          "language",
          origins.flatMap(({ languages = [] }) => languages),
          choices,
          nameOf,
        ),
      ],
      [
        "Skills",
        proficiencyParts(
          "skill",
          origins.flatMap(({ skillProficiencies = [] }) => skillProficiencies),
          choices,
          nameOf,
        ),
      ],
      [
        "Tools",
        proficiencyParts(
          "tool",
          origins.flatMap(({ toolProficiencies = [] }) => toolProficiencies),
          choices,
          nameOf,
        ),
      ],
      ["Weapons", fixed(sorted(weapons.map((weapon) => nameOf("item", weapon))))],
      ["Cantrip", spellParts(spellChoices.filter(isCantrip))],
      ["Spells", spellParts(spellChoices.filter((choice) => !isCantrip(choice)))],
      ["Subrace", sole === null ? [] : [subraceAbilities ? `${sole.name}: ${subraceAbilities}` : sole.name]],
    ]),
    traits: originTraits(origins, darkvisionTrait(record), nameOf),
    ...(subraces.length > 0 && { subraces }),
  };
}
