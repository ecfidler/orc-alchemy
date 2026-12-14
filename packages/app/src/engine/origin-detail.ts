// What the detail panel of the Background and Race steps shows for an option (ORC-347, ORC-348,
// docs/design/character-builder.md "The list and the panel"): the description, the facts in a definition list, and the
// feature or the traits. For a background, the facts are the skills, the languages, the tools and the equipment. For a
// race, they are the ability scores, the size and speed, the languages, and the one subrace of a race with one. It
// reads the record of the option: the item of a content pack or of the character's custom content, or the SRD
// background or race of the engine's content list. The choices of a race are in its option of the template. The engine
// builds a character's proficiencies as keys, so the names come from the template (proficiencyNames) and from the
// engine's item lists.

import type { TemplateOption, TemplateSelection } from "@pubdoor/dmv";
import { isMap, unqualify } from "./content.ts";
import { breathWeaponText, breathWeaponUse, type RaceDetailGives, type RaceGives } from "./race-gives.ts";
import { pickableSubraces, SUBRACE_KEY, soleSubrace, subraceOptions } from "./race-step.ts";
import { listText } from "./selection-control.ts";
import { ABILITIES, ABILITY_NAMES, abilityOfKey, capitalized, keyToName } from "./sheet-text.ts";
import { srdList } from "./srd-lists.ts";
import { unkeyword } from "./strict.ts";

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

/** The name of a skill, a tool, a language or an item by its key. */
export type NameOf = (kind: "skill" | "tool" | "language" | "item", key: string) => string;

/**
 * The value with the Transit keyword marks taken off: each key of each map at any depth, and each keyword value, as
 * the engine's content list has them. A pack item has its keys as "~:name".
 */
export function plainRecord(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plainRecord);
  if (isMap(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [unkeyword(k), plainRecord(v)]));
  return typeof value === "string" ? unkeyword(value) : value;
}

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** A count as a word with a capital letter, "Two"; a count above ten as its digits. */
export const countWord = (n: number) => WORDS[n] ?? String(n);

/** The keys of a map whose value is not false or 0, as the forms store a set: {:insight true}. */
const keysOf = (value: unknown): string[] => (isMap(value) ? Object.entries(value).filter(([, v]) => v !== false && v !== 0 && v != null) : []).map(([k]) => k);

/** The names of a choice of the player, as the forms store it: {:choose 2 :options {:any true}} or {:choose 1 :options {:a true :b true}}. */
function choiceText(choice: unknown, name: (key: string) => string): string | null {
  if (!isMap(choice)) return null;
  const n = Number(choice.choose ?? 1);
  const options = keysOf(choice.options);
  if (n <= 0) return null;
  if (options.length === 0 || options.includes("any")) return `${countWord(n)} of your choice`;
  return `${countWord(n)} of ${options.map(name).join(", ")}`;
}

/** The words, one and many, of each "Any …" choice of :profs :tool-options, by the key the background form stores (BackgroundForm.tsx). */
export const TOOL_CHOICES: Record<string, [one: string, many: string]> = {
  "artisans-tool": ["artisan's tool", "artisan's tools"],
  "musical-instrument": ["musical instrument", "musical instruments"],
  "gaming-set": ["gaming set", "gaming sets"],
};

/** The tool choices of :profs :tool-options {:artisans-tool 1}: "One artisan's tool of your choice". */
function toolChoices(options: unknown): string[] {
  if (!isMap(options)) return [];
  return Object.entries(options).flatMap(([key, value]) => {
    const n = Number(value);
    if (!(n > 0)) return [];
    const [one, many] = TOOL_CHOICES[key] ?? [keyToName(key).toLowerCase(), keyToName(key).toLowerCase()];
    return [`${countWord(n)} ${n === 1 ? one : many} of your choice`];
  });
}

/** The fixed proficiencies of a kind and the choices, as one fact value; null when there are none. */
function proficiencyValue(fixed: string[], choices: (string | null)[]): string | null {
  const parts = [...(fixed.length > 0 ? [fixed.join(", ")] : []), ...choices.filter((c): c is string => c !== null)];
  return parts.length > 0 ? parts.join("; ") : null;
}

/** The item with its count when it is more than one: "Incense (5)". */
const counted = (name: string, n: unknown) => (Number(n) > 1 ? `${name} (${n})` : name);

/**
 * The equipment fact of a background: its items, each of its equipment choices as its options with "or", and its
 * gold. Null when it has none.
 */
function equipmentValue(record: Record<string, unknown>, nameOf: NameOf): string | null {
  const items = isMap(record.equipment) ? Object.entries(record.equipment).map(([key, n]) => counted(nameOf("item", key), n)) : [];
  const choices = (Array.isArray(record["equipment-choices"]) ? record["equipment-choices"] : []).flatMap((choice) => {
    if (!isMap(choice)) return [];
    const options = keysOf(choice.options).map((key) => nameOf("item", key));
    return options.length > 0 ? [options.join(" or ")] : typeof choice.name === "string" ? [choice.name] : [];
  });
  const treasure = isMap(record.treasure) ? Object.entries(record.treasure).filter(([, n]) => Number(n) > 0) : [];
  const parts = [...items, ...choices, ...treasure.map(([coin, n]) => `${n} ${coin}`)];
  return parts.length > 0 ? parts.join(", ") : null;
}

/** The traits of a record: the name and the description, or else the summary. A trait with neither has its name only. */
export function traitsOf(record: Record<string, unknown>): DetailTrait[] {
  return (Array.isArray(record.traits) ? record.traits : []).flatMap((trait) =>
    isMap(trait) ? [{ name: String(trait.name ?? "").trim(), text: String(trait.description ?? trait.summary ?? "").trim() }] : [],
  );
}

/**
 * The detail of a background from its plain record (plainRecord): the description (:help), the facts Skills,
 * Languages, Tools and Equipment, each only when the background gives it, and its features.
 */
export function backgroundDetail(record: Record<string, unknown>, nameOf: NameOf): OptionDetail {
  const profs = isMap(record.profs) ? record.profs : {};
  const name = (kind: "skill" | "tool" | "language") => (key: string) => nameOf(kind, key);
  const facts: DetailFact[] = [];
  const add = (label: string, value: string | null) => {
    if (value !== null) facts.push({ label, value });
  };
  add("Skills", proficiencyValue(keysOf(profs.skill).map(name("skill")), [choiceText(profs["skill-options"], name("skill"))]));
  add("Languages", proficiencyValue(keysOf(profs.language).map(name("language")), [choiceText(profs["language-options"], name("language"))]));
  add("Tools", proficiencyValue(keysOf(profs.tool).map(name("tool")), toolChoices(profs["tool-options"])));
  add("Equipment", equipmentValue(record, nameOf));
  return { description: String(record.help ?? "").trim(), facts, traits: traitsOf(record) };
}

/**
 * The function that names a key: the name in `names` by "{kind}:{key}" (proficiencyNames), else the item name in
 * `items`, else the name of the key, "Clothes Common".
 */
export function nameLookup(names: Map<string, string>, items: Map<string, string>): NameOf {
  return (kind, key) => (kind === "item" ? items.get(key) : names.get(`${kind}:${key}`)) ?? keyToName(unqualify(key));
}

/**
 * The ability score increases of a record (:abilities), the largest first, then in the order of the abilities:
 * "Charisma +2, Intelligence +1".
 */
function abilityText(abilities: unknown): string[] {
  if (!isMap(abilities)) return [];
  const by = new Map(Object.entries(abilities).map(([key, n]) => [abilityOfKey(key), Number(n)]));
  return ABILITIES.flatMap((a) => {
    const n = by.get(a);
    return n ? [[n, a] as const] : [];
  })
    .sort(([a], [b]) => b - a)
    .map(([n, a]) => `${ABILITY_NAMES[a]} ${n > 0 ? "+" : ""}${n}`);
}

/** The ability score increases of a template option, from its modifiers ("ability-increases", name "WIS", value "+1"). */
function modifierAbilities(option: TemplateOption): string[] {
  return (option.modifiers ?? []).flatMap(({ key, name, value }) => {
    const ability = key === "ability-increases" && typeof name === "string" ? abilityOfKey(name.toLowerCase()) : null;
    // A pack subrace can store an increase of 0, as the Standard (Feral) Tiefling has Charisma 0.
    return ability === null || Number(value) === 0 ? [] : [`${ABILITY_NAMES[ability]} ${value}`];
  });
}

/** The selections of a race option with the tag (raceSelections), but not the Subrace selection. */
const raceChoices = (option: TemplateOption | undefined, tag: string): TemplateSelection[] =>
  raceSelections(option).filter((s) => s.key !== SUBRACE_KEY && (s.tags ?? []).includes(tag));

/** A choice of the race of `n` from the options: "One of your choice" above six options, else "One of Dwarvish, Elvish". */
function raceChoiceText(selection: TemplateSelection): string {
  const n = selection.max ?? selection.min ?? 1;
  return selection.options.length > 6 ? `${countWord(n)} of your choice` : `${countWord(n)} of ${selection.options.map((o) => o.name).join(", ")}`;
}

/** The languages of a race record: a list, or a set as a pack item stores it ({"~#set": [...]}), in the order of the alphabet. */
function languagesOf(value: unknown): string[] {
  const list = Array.isArray(value) ? value : isMap(value) && Array.isArray(value["~#set"]) ? value["~#set"] : [];
  return list.map(String).sort((a, b) => a.localeCompare(b));
}

/** The names in the order of the alphabet. */
const sorted = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b));

/** "You get Hellish Rebuke at level 3 and Darkness at level 5." for the spells that a race gives after level 1. */
const unlockText = (spells: RaceGives["spells"]) => `You get ${listText(spells.map((s) => `${keyToName(s.value.key)} at level ${s.level}`))}.`;

/**
 * True when the text has the words as a whole word, in any case: "Fire Bolt" in "cast fire bolt", not "Shield" in
 * "shielding". The match is not case-sensitive, because the engine's text of a trait can have a spell name in lower
 * case: "You know thaumaturgy".
 */
const says = (text: string, words: string) => new RegExp(`\\b${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);

/** True when each option of the selection gives a damage resistance, as the Draconic Ancestry of the Dragonborn. */
const givesResistance = (s: TemplateSelection) =>
  s.options.length > 0 && s.options.every((o) => (o.modifiers ?? []).some((m) => m.key === "damage-resistances" && typeof m.name === "string"));

/**
 * The trait of the hit points that the engine gives a race: the SRD trait of the Hill Dwarf, Dwarven Toughness, when
 * the SRD text has it (ORC-503), or else a text from the engine's number.
 */
function hitPointsTrait(hitPoints: number, srdText: TraitTextOf): DetailTrait {
  const toughness = srdText("Dwarven Toughness");
  if (toughness !== undefined) return { name: "Dwarven Toughness", text: toughness };
  return { name: "Hit Points", text: `Your hit point maximum increases by ${hitPoints} for each of your levels.` };
}

/**
 * The listed traits with those that the engine gives the race (raceDetailGives) and the list does not have, after
 * them:
 * - each trait of the built character whose name the list does not have, with its SRD text (srdText) or else the
 *   engine's text, such as the Hellish Resistance of the Tiefling;
 * - each area attack, such as the Breath Weapon of the Dragonborn (breathWeaponText). It keeps the engine's text: the
 *   SRD text of the Breath Weapon needs the table of the Draconic Ancestry, which the panel does not show;
 * - "Damage Resistance" for a required choice of the race whose each option gives a damage resistance, such as the
 *   Draconic Ancestry, and for a damage type that no text names;
 * - "Hit Points" for the hit points for each level, such as those of the Hill Dwarf, when no text names hit points;
 * - "Spells" for the spells that no text names.
 * A trait whose engine text names a spell that comes after level 1 gets the level of the spell: the engine's text of
 * the Infernal Legacy of the Tiefling is that of a character who has each spell. The SRD text says the levels.
 */
function withEngineTraits(
  listed: DetailTrait[],
  option: TemplateOption | undefined,
  { gives, areaChoice }: RaceDetailGives,
  srdText: TraitTextOf,
): DetailTrait[] {
  const listedNames = new Set(listed.map((t) => t.name));
  const all: DetailTrait[] = [
    ...listed,
    ...gives.traits.flatMap((t) => {
      const name = String(t.name ?? "").trim();
      return listedNames.has(name) ? [] : [{ name, text: srdText(name) ?? capitalized(String(t.summary ?? "").trim()) }];
    }),
    ...gives.attacks
      .filter((a) => !listedNames.has(a.name))
      .map((a) => ({ name: a.name, text: `${breathWeaponText(a, areaChoice ?? undefined)} ${breathWeaponUse(a.name)}` })),
  ];
  const named = (words: string) => all.some((t) => says(t.text, words));
  const resistanceChoices = raceSelections(option).filter((s) => (s.min ?? 0) >= 1 && givesResistance(s));
  // A text names a resistance when it names the damage type and resistance: "resistance to poison damage". The Breath
  // Weapon of a copy names its damage type, "takes 2d6 fire damage", and not the resistance.
  const resistances = gives.resistances.filter((r) => !all.some((t) => says(t.text, r) && /resist/i.test(t.text)));
  // The spells that no text names, for the trait "Spells".
  const spells = gives.spells.filter((s) => !named(keyToName(s.value.key)));
  const ownKnown = spells.filter((s) => s.level <= 1);
  const ownLater = spells.filter((s) => s.level > 1);
  const abilities = [...new Set(spells.map((s) => abilityOfKey(s.value.ability)))];
  const late = gives.spells.filter((s) => s.level > 1);
  return [
    ...all.map((t) => {
      // The SRD text of a trait already says the level of each spell: "When you reach 3rd level, you can cast…".
      if (srdText(t.name) === t.text) return t;
      const mentioned = late.filter((s) => says(t.text, keyToName(s.value.key)));
      return mentioned.length > 0 ? { ...t, text: `${t.text} ${unlockText(mentioned)}` } : t;
    }),
    ...resistanceChoices.map((s) => ({
      name: "Damage Resistance",
      text: srdText("Damage Resistance") ?? `You have resistance to the damage type of your ${s.name}.`,
    })),
    ...(resistances.length > 0 ? [{ name: "Damage Resistance", text: `You have resistance to ${listText(resistances)} damage.` }] : []),
    ...(gives.hitPoints > 0 && !named("hit point maximum") ? [hitPointsTrait(gives.hitPoints, srdText)] : []),
    ...(spells.length > 0
      ? [
          {
            name: "Spells",
            text: [
              ...(ownKnown.length > 0 ? [`You know ${listText(ownKnown.map((s) => keyToName(s.value.key)))}.`] : []),
              ...(ownLater.length > 0 ? [unlockText(ownLater)] : []),
              ...(abilities.length === 1 && abilities[0] !== null ? [`${ABILITY_NAMES[abilities[0]]} is the spellcasting ability for these spells.`] : []),
            ].join(" "),
          },
        ]
      : []),
  ];
}

/** The selections of the one subrace of a race option (soleSubrace); [] for a race with none or with more than one. */
function soleSubraceSelections(option: TemplateOption | undefined): TemplateSelection[] {
  const sole = soleSubrace(option);
  return sole === null ? [] : (subraceOptions(option).find((o) => o.key === sole.key)?.selections ?? []);
}

/** The selections of a race option: its own, not those of its subraces, and those of its one subrace (soleSubrace). */
const raceSelections = (option: TemplateOption | undefined) => [...(option?.selections ?? []), ...soleSubraceSelections(option)];

/**
 * The record of a subrace by its option key and its name: a pack subrace, or the traits of an SRD subrace, which the
 * engine's race list does not have. undefined when there is none.
 */
export type SubraceRecordOf = (key: string, name: string) => Record<string, unknown> | undefined;

/** The spells of a subrace record, as a pack stores them: [{:level 1 :value {:ability :cha :key :vicious-mockery}}]. */
function subraceSpells(spells: unknown): { level: number; key: string }[] {
  return (Array.isArray(spells) ? spells : []).flatMap((spell) => {
    const value = isMap(spell) && isMap(spell.value) ? spell.value : undefined;
    return value && typeof value.key === "string" ? [{ level: Number(isMap(spell) ? spell.level : 1) || 1, key: unqualify(value.key) }] : [];
  });
}

/** A subrace of a race option: its key and name, its option of the template, and its record, when one is found. */
interface SubraceParts {
  key: string;
  name: string;
  ofTemplate: TemplateOption | undefined;
  own: Record<string, unknown> | undefined;
}

/**
 * The subraces of a race option that a player can pick (pickableSubraces), in the order of the names, as the cards, with
 * their records: the entry of the race record's :subraces with the name (an SRD race), with the fields of `recordOf`
 * over it (a pack subrace, or the traits of an SRD subrace).
 */
function subraceParts(option: TemplateOption | undefined, record: Record<string, unknown>, recordOf?: SubraceRecordOf): SubraceParts[] {
  const inline = (Array.isArray(record.subraces) ? record.subraces : []).filter(isMap);
  const subraces = [...pickableSubraces(option)].sort((a, b) => a.name.localeCompare(b.name));
  return subraces.map(({ key, name }) => ({
    key,
    name,
    ofTemplate: subraceOptions(option).find((o) => o.key === key),
    own: ownRecord(
      inline.find((s) => s.name === name),
      recordOf?.(key, name),
    ),
  }));
}

/** The record of a subrace from the race record and from `recordOf`, the second over the first; undefined with neither. */
function ownRecord(inRace: Record<string, unknown> | undefined, given: Record<string, unknown> | undefined) {
  return inRace === undefined && given === undefined ? undefined : { ...inRace, ...given };
}

/** The ability score increases of a subrace: from the modifiers of its option, or else from its record. */
function subraceAbilities({ ofTemplate, own }: SubraceParts): string[] {
  const fromModifiers = ofTemplate ? modifierAbilities(ofTemplate) : [];
  return fromModifiers.length > 0 ? fromModifiers : own ? abilityText(own.abilities) : [];
}

/** The spells of a pack subrace that no text of its traits names: the trait Devil's Tongue names its three spells. */
const unnamedSpells = ({ own }: SubraceParts, traits: DetailTrait[]) =>
  (own ? subraceSpells(own.spells) : []).filter((spell) => !traits.some((t) => says(t.text, keyToName(spell.key))));

/** True when the subrace gives hit points for each level (the Hill Dwarf), and no trait of its record names them. */
const subraceHitPoints = ({ ofTemplate }: SubraceParts, traits: DetailTrait[]) =>
  (ofTemplate?.modifiers ?? []).some((m) => m.key === "hit-point-level-bonus") && !traits.some((t) => says(t.text, "hit point"));

/**
 * The subrace table of a race option (ORC-435, docs/design/character-builder.md "The list and the panel"): a row for
 * each subrace that a player can pick (subraceParts). The traits are the names of the traits of its record, then "Hit
 * Points" for the hit points for each level that no trait names, then "Spells: …" for the spells of a pack subrace that
 * no trait names (unnamedSpells). [] for a race with fewer than two subraces: the Subrace fact shows the one subrace of
 * a race with one.
 */
export function subraceRows(option: TemplateOption | undefined, record: Record<string, unknown>, recordOf?: SubraceRecordOf): SubraceRow[] {
  const subraces = subraceParts(option, record, recordOf);
  if (subraces.length < 2) return [];
  return subraces.map((parts) => {
    const traits = parts.own ? traitsOf(parts.own) : [];
    const spells = unnamedSpells(parts, traits);
    return {
      key: parts.key,
      name: parts.name,
      abilities: subraceAbilities(parts),
      traits: [
        ...traits.flatMap((t) => (t.name ? [t.name] : [])),
        ...(subraceHitPoints(parts, traits) ? ["Hit Points"] : []),
        ...(spells.length > 0 ? [`Spells: ${spells.map((s) => keyToName(s.key)).join(", ")}`] : []),
      ],
    };
  });
}

/**
 * The full text of the subrace with the key of a race option (ORC-435), which shows below the Subrace cards after its
 * pick: the description of its record, the facts Ability scores, Speed and Darkvision, each only when the subrace
 * gives it, and the traits with their text, then "Hit Points" and "Spells" as in subraceRows. Null for a key that is
 * not a subrace of the race.
 */
export function subraceDetail(
  option: TemplateOption | undefined,
  record: Record<string, unknown>,
  key: string,
  recordOf?: SubraceRecordOf,
): OptionDetail | null {
  const parts = subraceParts(option, record, recordOf).find((p) => p.key === key);
  if (parts === undefined) return null;
  const { own } = parts;
  const facts: DetailFact[] = [];
  const add = (label: string, value: string | null) => {
    if (value !== null) facts.push({ label, value });
  };
  const abilities = subraceAbilities(parts);
  add("Ability scores", abilities.length > 0 ? abilities.join(", ") : null);
  add("Speed", own && Number(own.speed) > 0 ? `${own.speed} ft.` : null);
  add("Darkvision", own && Number(own.darkvision) > 0 ? `${own.darkvision} ft.` : null);
  const traits = own ? traitsOf(own) : [];
  const spells = unnamedSpells(parts, traits);
  const known = spells.filter((s) => s.level <= 1).map((s) => keyToName(s.key));
  const later = spells.filter((s) => s.level > 1).map((s) => `${keyToName(s.key)} at level ${s.level}`);
  const spellText = [...(known.length > 0 ? [`You know ${listText(known)}.`] : []), ...(later.length > 0 ? [`You get ${listText(later)}.`] : [])].join(" ");
  return {
    description: own ? String(own.help ?? own.description ?? "").trim() : "",
    facts,
    traits: [
      ...traits,
      ...(subraceHitPoints(parts, traits) ? [{ name: "Hit Points", text: "Your hit point maximum increases with each of your levels." }] : []),
      ...(spellText ? [{ name: "Spells", text: spellText }] : []),
    ],
  };
}

/** The SRD text of the trait of an SRD race with the name, as one plain text; undefined when the SRD has none. */
export type TraitTextOf = (name: string) => string | undefined;

/**
 * What raceDetail takes besides the record and the option: what the engine gives the race, the names of the keys, and
 * the SRD text of the traits.
 */
export interface RaceDetailFrom {
  /** The record of a pack subrace, for the subrace table (subraceRows). */
  subraceRecordOf?: SubraceRecordOf;
  /** What the engine gives the race (raceDetailGives). Without it, the panel has only what the record has. */
  engine?: RaceDetailGives;
  /** The name of a skill, a tool or a weapon by its key. The name of the key without it. */
  nameOf?: NameOf;
  /**
   * The SRD text of the Compendium for a trait of an SRD race and its one subrace (ORC-503). A trait with SRD text shows
   * it in place of the text of the record or of the engine. Without it, or for a pack race, the traits keep their text.
   */
  srdText?: TraitTextOf;
}

/**
 * The detail of a race from its plain record (plainRecord), its option of the template (with its choices), and what
 * the engine gives it (raceDetailGives): the description (:help), the facts Ability scores, "Size, speed", Languages,
 * Skills, Tools, Weapons, Cantrip, Spells and Subrace, each only when the race gives it, and the darkvision and the traits. A choice of
 * the player shows after the fixed part: "Charisma +2; +1 to two of your choice". The Subrace fact is the one subrace
 * of a race with one (soleSubrace), with its ability score increases: "Hill Dwarf: Wisdom +1". The choices, the
 * proficiencies and the traits of that subrace are those of the race, because the pick of the race picks it too. A
 * race with more than one subrace has no Subrace fact: the block of the race has the Subrace row in Choices. After the
 * traits of the record are those that only the engine gives (withEngineTraits).
 */
export function raceDetail(record: Record<string, unknown>, option: TemplateOption | undefined, from: RaceDetailFrom = {}): OptionDetail {
  const nameOf: NameOf = from.nameOf ?? ((_kind, key) => keyToName(unqualify(key)));
  const gives = from.engine?.gives;
  const facts: DetailFact[] = [];
  const add = (label: string, parts: string[]) => {
    if (parts.length > 0) facts.push({ label, value: parts.join("; ") });
  };
  const fixed = (parts: string[]) => (parts.length > 0 ? [parts.join(", ")] : []);
  const increases = raceChoices(option, "ability-scores").map((s) => {
    const amount = s.options[0]?.modifiers?.find((m) => m.value !== undefined)?.value ?? "+1";
    return `${amount} to ${countWord(s.max ?? 1).toLowerCase()} of your choice`;
  });
  add("Ability scores", [...fixed(abilityText(record.abilities)), ...increases]);
  const size = typeof record.size === "string" ? keyToName(record.size) : null;
  const speed = Number(record.speed) > 0 ? `${record.speed} ft.` : null;
  add("Size, speed", [[size, speed].filter((p) => p !== null).join(", ")].filter(Boolean));
  add("Languages", [...fixed(languagesOf(record.languages)), ...raceChoices(option, "language-profs").map(raceChoiceText)]);
  const names = (kind: "skill" | "tool" | "item", keys: string[] | undefined) => fixed(sorted((keys ?? []).map((k) => nameOf(kind, k))));
  add("Skills", [...names("skill", gives?.skills), ...raceChoices(option, "skill-profs").map(raceChoiceText)]);
  add("Tools", [...names("tool", gives?.tools), ...raceChoices(option, "tool-profs").map(raceChoiceText)]);
  add("Weapons", names("item", gives?.weapons));
  // A spell choice, such as the cantrip of a High Elf, by the kind of its line in the other-steps list (lineKind).
  const spellChoices = raceChoices(option, "spells");
  const isCantrip = (s: TemplateSelection) => /cantrip/i.test(`${s.key} ${s.name}`);
  add("Cantrip", spellChoices.filter(isCantrip).map(raceChoiceText));
  add("Spells", spellChoices.filter((s) => !isCantrip(s)).map(raceChoiceText));
  const sole = soleSubrace(option);
  const ofRecord = sole === null ? undefined : (Array.isArray(record.subraces) ? record.subraces : []).find((s) => isMap(s) && s.name === sole.name);
  if (sole !== null) {
    const subrace = subraceOptions(option).find((o) => o.key === sole.key);
    const parts = subrace ? modifierAbilities(subrace) : [];
    add("Subrace", [parts.length > 0 ? `${sole.name}: ${parts.join(", ")}` : sole.name]);
  }
  const darkvision =
    Number(record.darkvision) > 0 ? [{ name: "Darkvision", text: `You see in dim light within ${record.darkvision} feet as in bright light.` }] : [];
  const srdText = from.srdText ?? (() => undefined);
  const listed = [...darkvision, ...traitsOf(record), ...(isMap(ofRecord) ? traitsOf(ofRecord) : [])].map((t) => ({ ...t, text: srdText(t.name) ?? t.text }));
  const subraces = subraceRows(option, record, from.subraceRecordOf);
  return {
    description: String(record.help ?? "").trim(),
    facts,
    traits: from.engine === undefined ? listed : withEngineTraits(listed, option, from.engine, srdText),
    ...(subraces.length > 0 && { subraces }),
  };
}

/** The SRD races of the engine's content list (srdList). */
export const srdRaces = () => srdList("races");

/** The SRD backgrounds of the engine's content list (srdList). */
export const srdBackgrounds = () => srdList("backgrounds");

/** The name of each item of the engine's equipment, weapon and armor lists, by key. The map is made once. */
let itemNames: Promise<Map<string, string>> | undefined;
export function srdItemNames(): Promise<Map<string, string>> {
  itemNames ??= Promise.all([srdList("equipment"), srdList("weapons"), srdList("armor")]).then(
    (lists) => new Map(lists.flat().map(({ key, name }) => [key, name])),
  );
  return itemNames;
}
