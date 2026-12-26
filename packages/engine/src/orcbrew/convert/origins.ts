// The races, subraces and feats of a stored 2014 pack as engine records.
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest" and
// "`.orcbrew` pipeline, conflict settlement, and static validation"). Port
// of race-option, subrace-option and feat-option-from-cfg of options.cljc.

import { nameToKey } from "../../core/template.ts";
import { Size } from "../../format/schema.ts";
import type {
  FeatPrereq2014,
  FeatRecord2014,
  InnateSpellSpecRecord2014,
  OriginChoiceSpec2014,
  OriginMechanics2014,
  RaceRecord2014,
  SubraceRecord2014,
} from "../../format/srd51-schema.ts";
import { findRecord2014 } from "../../rules2014/content.ts";
import { collectionItems, isStoredKeyword, isStoredText, type StoredValue, textOf, untag, valueAt } from "../stored.ts";
import { abilityChoice, languageChoices, placedIncreases, raceWeaponChoice, skillChoices } from "./choices.ts";
import type { ConvertContext } from "./context.ts";
import { asAbility, asInt, asKey, asText, countAt, given, intFrom, keysAt, mapAt, mapsAt, type PackItem, readAt, readValue, report } from "./item.ts";
import { mergeMechanics, propChoices, propMechanics } from "./props.ts";
import { readFeatureParts, readTraits } from "./uses.ts";

/** The order of the choices of a race, as in the old app. */
const RACE_CHOICE_ORDER = ["asi", "skill-proficiency", "subrace", "languages", "weapon-proficiency"];

const asSize = (value: StoredValue) => Size.safeParse(asKey(value)?.toLowerCase()).data;

/** The keys of a proficiency list: a keyword, or a pair of a keyword and a flag that only a class uses. */
function proficiencyList(item: PackItem, field: string): string[] {
  const list = readAt(item, [field], "a list", collectionItems) ?? [];
  return list.flatMap((entry, i) => readValue(item, [field, i], Array.isArray(entry) ? (entry[0] ?? null) : entry, "a proficiency", asKey) ?? []);
}

/** The weapon choice of a race. It asks for no more weapons than it has (ORC-310). */
function weaponChoices(item: PackItem, { srd }: ConvertContext): OriginChoiceSpec2014[] {
  const path = ["~:profs", "~:weapon-proficiency-options"];
  const count = countAt(item, path);
  if (mapAt(item, [...path, "~:options"])["~:any"]) return count > 0 ? [raceWeaponChoice(count)] : [];
  // The reference check reports a weapon that no content has.
  const weapons = keysAt(item, [...path, "~:options"], "all", "a weapon key", asKey).filter((key) => findRecord2014(srd, "weapons", key));
  const max = Math.min(count, weapons.length);
  return max > 0 ? [raceWeaponChoice(max, weapons)] : [];
}

/** The spells that a race or a subrace gives from a character level. */
function innateSpells(item: PackItem, { spells }: ConvertContext): InnateSpellSpecRecord2014[] {
  return mapsAt(item, ["~:spells"]).flatMap(({ value: entry, path }) => {
    const spell = asKey(valueAt(entry, ["~:value", "~:key"]));
    if (spell === undefined) {
      report(item, path, "has an innate spell with no spell, so it is left out");
      return [];
    }
    const ability = asAbility(valueAt(entry, ["~:value", "~:ability"]));
    if (ability === undefined) report(item, path, `has no ability for the innate spell "${spell}", and the engine uses Charisma`);
    const from = entry["~:level"] ?? null;
    const minLevel = from === null ? undefined : readValue(item, [...path, "~:level"], from, "a character level", intFrom(0, 20));
    const known = spells.get(spell)?.level;
    const castLevel = asInt(valueAt(entry, ["~:value", "~:level"]));
    return {
      spell,
      ability: ability ?? "cha",
      ...(minLevel ? { minLevel } : {}),
      ...((known ?? castLevel ?? 0) === 0 ? { atWill: true } : {}),
      // A spell with no record has its level here too.
      ...(castLevel && castLevel > (known ?? 0) && castLevel <= 9 ? { castLevel } : {}),
    };
  });
}

/** What a race and a subrace store in the same way. */
function originMechanics(item: PackItem, context: ConvertContext): OriginMechanics2014 {
  const abilityIncreases = Object.entries(mapAt(item, ["~:abilities"])).flatMap(([key, value]) => {
    if (value === null) return [];
    const ability = readValue(item, ["~:abilities", key], key, "an ability", asAbility);
    const amount = ability && readValue(item, ["~:abilities", key], value, "a whole number", asInt);
    return ability && amount ? [{ ability, amount }] : [];
  });
  const own: OriginMechanics2014 = {
    ...given("size", readAt(item, ["~:size"], "a size", asSize)),
    ...given("speed", readAt(item, ["~:speed"], "a speed", intFrom(0))),
    ...given("darkvision", readAt(item, ["~:darkvision"], "a range", intFrom(0))),
    ...given("abilityIncreases", abilityIncreases),
    ...given("toolProficiencies", keysAt(item, ["~:profs", "~:tool"], "on", "a tool key", asKey)),
    ...given("armorProficiencies", proficiencyList(item, "~:armor-proficiencies")),
    ...given("weaponProficiencies", proficiencyList(item, "~:weapon-proficiencies")),
    ...given("innateSpells", innateSpells(item, context)),
    ...given("features", readTraits(item)),
  };
  return mergeMechanics(own, propMechanics(item));
}

const languageKey = (value: StoredValue): string | undefined => {
  if (isStoredKeyword(value)) return asKey(value);
  return isStoredText(value) && textOf(value).trim() !== "" ? nameToKey(textOf(value)) : undefined;
};

/** The languages of a race, which it stores by their names. */
function raceLanguages(item: PackItem): string[] {
  const value = item.data["~:languages"] ?? null;
  const names = collectionItems(value);
  if (value !== null && names === undefined) report(item, ["~:languages"], "has languages that are not a list");
  return (names ?? []).flatMap((name, i) => readValue(item, ["~:languages", i], name, "a language", languageKey) ?? []);
}

const increasedBy = ({ abilityIncreases = [] }: OriginMechanics2014) => abilityIncreases.map(({ ability }) => ability);

/** A race. Its subraces are records of their own. */
export function convertRace(item: PackItem, context: ConvertContext): RaceRecord2014 {
  const mechanics = originMechanics(item, context);
  return {
    key: item.key,
    name: item.name,
    ...given("description", asText(item.data["~:help"])),
    ...mergeMechanics({ ...given("languages", raceLanguages(item)) }, mechanics),
    ...given("choices", [
      ...placedIncreases(item, increasedBy(mechanics)),
      ...skillChoices(item, "on"),
      ...languageChoices(item),
      ...weaponChoices(item, context),
    ]),
    selectionOrder: RACE_CHOICE_ORDER,
  };
}

/** A subrace, or undefined when it names no race. */
export function convertSubrace(item: PackItem, context: ConvertContext): SubraceRecord2014 | undefined {
  const raceKey = asKey(item.data["~:race"]);
  if (raceKey === undefined) {
    report(item, ["~:race"], "names no race, so it is left out");
    return undefined;
  }
  const mechanics = originMechanics(item, context);
  return {
    key: item.key,
    name: item.name,
    raceKey,
    ...given("description", asText(item.data["~:help"])),
    ...mechanics,
    ...given("choices", [...placedIncreases(item, increasedBy(mechanics)), ...skillChoices(item, "on")]),
  };
}

/** The items of a set, or of a vector in its place. */
const setAt = (item: PackItem, field: string): StoredValue[] => readAt(item, [field], "a set", collectionItems) ?? [];

function featPrerequisites(item: PackItem): FeatPrereq2014 {
  const armor: string[] = [];
  const prerequisites: FeatPrereq2014 = {};
  setAt(item, "~:prereqs").forEach((prereq, i) => {
    const ability = asAbility(prereq);
    const key = ability ?? readValue(item, ["~:prereqs", i], prereq, "a prerequisite", asKey);
    if (ability) prerequisites.minAbility = { ...prerequisites.minAbility, [ability]: 13 };
    else if (key === "spellcasting") prerequisites.spellcasting = true;
    else if (key !== undefined) armor.push(key);
  });
  const races = keysAt(item, ["~:path-prereqs", "~:race"], "on", "a race key", asKey);
  return { ...prerequisites, ...(armor.length > 0 ? { armorProficiency: armor.length === 1 ? armor[0] : armor } : {}), ...given("race", races) };
}

/** The ability that a feat increases by 1, or the choice of one. ":saves?" adds the saving throw of the ability. */
function featAbilities(item: PackItem): { fixed: OriginMechanics2014; choices: OriginChoiceSpec2014[] } {
  const entries = setAt(item, "~:ability-increases");
  const isSaves = (entry: StoredValue) => isStoredKeyword(entry) && untag(entry) === "saves?";
  const savingThrow = entries.some(isSaves);
  const abilities = [
    ...new Set(entries.flatMap((entry, i) => (isSaves(entry) ? [] : (readValue(item, ["~:ability-increases", i], entry, "an ability", asAbility) ?? [])))),
  ];
  if (abilities.length > 1) return { fixed: {}, choices: [abilityChoice(abilities, savingThrow)] };
  const [ability] = abilities;
  if (ability === undefined) return { fixed: {}, choices: [] };
  return { fixed: { abilityIncreases: [{ ability, amount: 1 }], ...(savingThrow ? { savingThrowProficiencies: [ability] } : {}) }, choices: [] };
}

/** A feat. Its own text, uses and section are its first feature, and its traits are the others. */
export function convertFeat(item: PackItem): FeatRecord2014 {
  const text = asText(item.data["~:description"]) ?? "";
  const abilities = featAbilities(item);
  const prerequisites = featPrerequisites(item);
  const own = { id: `feat/${item.key}`, name: item.name, text, ...readFeatureParts(item, item.data, []) };
  return {
    key: item.key,
    name: item.name,
    ...given("description", asText(item.data["~:description"])),
    ...(Object.keys(prerequisites).length > 0 ? { prerequisites } : {}),
    ...mergeMechanics(abilities.fixed, propMechanics(item)),
    features: [own, ...readTraits(item)],
    ...given("choices", [...abilities.choices, ...propChoices(item)]),
  };
}
