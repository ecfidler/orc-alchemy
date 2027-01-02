// The ability list, and the names and number text that the sheet and the forms show.

import { setItems, tag, unqualify, untag } from "@orc-alchemy/engine/2014/stored";
import { isMarkdown } from "../compendium/markdown-blocks.ts";
import { srdCatalogs } from "./catalogs.ts";
import { mapOf } from "./content.ts";
import type { Ability, WeaponAttack } from "./sheet.ts";

export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

/** The name of each ability. */
export const ABILITY_NAMES: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

/** The ability of a stored or built ability key, bare or qualified ("~:wis", "orcpub.dnd.e5.character/wis"), or null for another value. */
export function abilityOfKey(key: unknown): Ability | null {
  if (typeof key !== "string") return null;
  const name = unqualify(untag(key));
  return (ABILITIES as string[]).includes(name) ? (name as Ability) : null;
}

/** The words of a race prerequisite of a homebrew feat (:path-prereqs {:race …}), from the name of the race: "Elf race". */
export const racePrereq = (race: string) => `${race} race`;

/**
 * The prerequisite of a pack feat as text, in the words of the feat form: each of its :prereqs in the order of the form,
 * then each race of :path-prereqs, by the name of the race that a character gets. Absent without any.
 */
export function featPrereqText(record: Record<string, unknown>, raceName: (key: string) => string): string | undefined {
  const keys = setItems(record[tag("prereqs")]).map(untag);
  const races = mapOf(mapOf(record[tag("path-prereqs")])[tag("race")]);
  const { featPrerequisites } = srdCatalogs();
  const words = [
    ...featPrerequisites.filter((prereq) => keys.includes(prereq.key)).map((prereq) => prereq.name),
    ...keys.filter((key) => !featPrerequisites.some((prereq) => prereq.key === key)),
    ...Object.entries(races).flatMap(([key, on]) => (on === true ? [racePrereq(raceName(untag(key)))] : [])),
  ];
  return words.length === 0 ? undefined : words.join(", ");
}

/** The ability score increase of a pack feat: "+1 to Strength or Dexterity", and the saving throws when it gives them. */
export function featIncreaseText(record: Record<string, unknown>): string | undefined {
  const keys = setItems(record[tag("ability-increases")]).map(untag);
  const names = keys.flatMap((key) => {
    const ability = abilityOfKey(key);
    return ability === null ? [] : [ABILITY_NAMES[ability]];
  });
  if (names.length === 0) return undefined;
  return `+1 to ${names.join(" or ")}${keys.includes("saves?") ? ", and proficiency in saving throws with that ability" : ""}`;
}

/** The text with a capital first letter: "at will" → "At will". */
export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The old app's capitalised kw-to-name: "crossbow-light" → "Crossbow Light". */
export const keyToName = (key: string) => unqualify(key).split("-").map(capitalized).join(" ");

/** The old app's sentensize: capitalise the first letter and end with a full stop. */
export const sentence = (text: string) => {
  const trimmed = text.trim();
  if (trimmed === "") return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1) + (trimmed.endsWith(".") ? "" : ".");
};

/** The text of a feature: a text without Markdown, as that of a pack, is a sentence. Markdown stays as it is. */
export const featureText = (text: string) => (isMarkdown(text) ? text : sentence(text));

export const byName = <T extends { name: string }>(items: T[]) => items.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

/** Sorts in place by key, in code-unit order: a stable order that does not depend on the locale. */
export const byKey = <T extends { key: string }>(items: T[]) => items.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

/** The name that a custom item with a blank name shows (ORC-121). */
export const UNNAMED_ITEM = "Unnamed item";

/** The name a feature or special attack shows when the engine gives it none. */
export const UNNAMED_FEATURE = "Unnamed feature";
// The engine's types say every feature has a name, but homebrew can leave a
// name out. Engine 0.3.1 also gave the Hunter's Evasion feature none (ORC-177).
export const nameOf = (feature: { name?: string | null }) => feature.name || UNNAMED_FEATURE;

/**
 * A signed number, for each bonus and modifier of the sheet and the builder (ORC-485): "+3", "+0" for zero, and a
 * true minus sign (U+2212) for a negative, "−1". Damage dice use it too: "1d6+3", "1d4−1".
 */
export const bonusStr = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** A number as an English ordinal for a level: 1st, 2nd, 3rd, 4th. */
export const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

export const blankToNull = (value: unknown) => ((typeof value === "string" && value.trim() !== "") || typeof value === "number" ? String(value) : null);

/** The notes after the damage of a weapon: "(1d10+3 two-handed)", "(off-hand 1d6)". A weapon with no dice has the off-hand modifier (ORC-485). */
export function weaponNotes({ versatileDamage, offHandDamage, offHandDamageModifier }: WeaponAttack): string[] {
  return [
    ...(versatileDamage === undefined ? [] : [`(${versatileDamage} two-handed)`]),
    ...(offHandDamageModifier === null ? [] : [`(off-hand ${offHandDamage ?? bonusStr(offHandDamageModifier)})`]),
  ];
}

/** The note after the damage of a cantrip with more than one beam, "(2 beams)", or null. */
export const beamsNote = (beams: number | null): string | null => (beams !== null && beams > 1 ? `(${beams} beams)` : null);

/** The rolls of the d20 that are a critical hit, from the lowest one: "19 or 20 on the d20", "18 to 20 on the d20". */
export const criticalHitRolls = (minimum: number) => `${minimum} ${minimum === 19 ? "or" : "to"} 20 on the d20`;

/** The classes with their levels: "Cleric 5 / Warlock 3". */
export const classLevels = (classes: readonly { name: string; level: number }[]) => classes.map(({ name, level }) => `${name} ${level}`).join(" / ");
