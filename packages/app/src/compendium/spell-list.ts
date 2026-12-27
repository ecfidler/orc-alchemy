// The filters, the sort and the cells of the spells table (ORC-393, docs/design/compendium.md "The spells table"), with
// no React: the table and its tests read this module. The generic parts of a list are in list.ts.

import { isStoredMap, tag } from "@orc-alchemy/engine/2014/stored";
import { capitalized, ordinal } from "../engine/sheet-text.ts";
import { durationParts } from "../engine/spell-text.ts";
import type { CompendiumIndex, CompendiumItem } from "./index.ts";
import { type AddressValues, sortPart, sourceName, wordPart, wordsPart } from "./list.ts";

/** The classes of the SRD that have a spell list, in the order of the names. */
const SRD_CASTERS = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"];

/** The schools of the SRD, in the order of the names. */
export const SCHOOLS = ["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation"];

/** The levels of the level chips: 0 (Cantrip) to 9. */
export const LEVELS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** The two filters of School and components that have the values Any (""), Yes and No. */
export const YES_NO = ["concentration", "ritual"] as const;

/** The words of the Components filter, and the component of the spell that each word asks for (ORC-407). */
export const COMPONENTS = { v: "verbal", s: "somatic", m: "material" } as const;

/**
 * The parts of the address of the spells table. The class words are the classes of the class filter, so the parts
 * change with the index; the first order is by level.
 */
export function spellParts(classes: readonly string[]) {
  return {
    sort: sortPart(["name", "level", "school", "time", "source"], "level"),
    level: wordsPart(LEVELS),
    class: wordsPart(classes),
    school: wordsPart(SCHOOLS),
    components: wordsPart(Object.keys(COMPONENTS)),
    concentration: wordPart(["yes", "no"]),
    ritual: wordPart(["yes", "no"]),
  };
}

export type SpellAddress = AddressValues<ReturnType<typeof spellParts>>;

/**
 * The classes of the class filter, as [key, name]: the eight SRD classes that have a spell list, and each pack class
 * with a spell list of its own (not `spell-list-kw`), in the order of the names. The name is that of the class that a
 * character gets for the key.
 */
export function classOptions(index: CompendiumIndex): [key: string, name: string][] {
  const packCasters = index.items("classes").flatMap((item) => {
    const spellcasting = item.record?.[tag("spellcasting")];
    const own = isStoredMap(spellcasting) && spellcasting[tag("spell-list-kw")] === undefined;
    return own ? [item.key] : [];
  });
  const keys = [...new Set([...SRD_CASTERS, ...packCasters])];
  return keys.map((key): [string, string] => [key, index.itemFor("classes", key)?.name ?? capitalized(key)]).sort((a, b) => a[1].localeCompare(b[1]));
}

/**
 * The level of a spell, or undefined for a pack spell whose pack gives none: the importer gives such a spell the level
 * 0, but it is not a cantrip.
 */
export const spellLevel = (item: CompendiumItem) =>
  item.record !== undefined && typeof item.record[tag("level")] !== "number" ? undefined : item.spell?.level;

/** Whether a spell has concentration: its duration starts with the word. */
export const concentrationOf = (item: CompendiumItem) => durationParts(item.spell?.duration ?? "").concentration;

/** Whether the flag of a spell agrees with a filter of Any (""), Yes and No. */
const agrees = (want: string, has: boolean) => want === "" || (want === "yes") === has;

/**
 * Whether the spell agrees with each filter of the filter row that is set. In one filter, one of the picked values is
 * sufficient, but for Components: the spell has each picked component.
 */
export function spellFilter(index: CompendiumIndex) {
  return (item: CompendiumItem, address: SpellAddress): boolean => {
    const spell = item.spell;
    if (address.level.length > 0 && !address.level.includes(String(spellLevel(item)))) return false;
    if (address.class.length > 0 && !index.spellClasses(item).some((key) => address.class.includes(key))) return false;
    if (address.school.length > 0 && (spell === undefined || !address.school.includes(spell.school.toLowerCase()))) return false;
    if (!address.components.every((word) => spell?.components?.[COMPONENTS[word as keyof typeof COMPONENTS]])) return false;
    return agrees(address.concentration, concentrationOf(item)) && agrees(address.ritual, Boolean(spell?.ritual));
  };
}

/** The count of the filters of School and components that are set: each school, each component, and each of the two that is not Any. */
export const moreCount = (address: SpellAddress) => address.school.length + address.components.length + YES_NO.filter((name) => address[name] !== "").length;

/** The Level cell: "Cantrip", or "1st" to "9th", as a level chip (ORC-414). Empty when the pack gives no level. */
export const levelText = (item: CompendiumItem) => {
  const level = spellLevel(item);
  return level === undefined ? "" : levelChip(String(level));
};

/** The name of a level chip: "Cantrip", or "1st" to "9th". */
export const levelChip = (level: string) => (level === "0" ? "Cantrip" : ordinal(Number(level)));

/** The School cell, such as "Evocation". Empty when the pack gives none: the importer gives such a spell "unknown". */
export function schoolText(item: CompendiumItem): string {
  const school = item.spell?.school.trim().toLowerCase() ?? "";
  return school === "" || school === "unknown" ? "" : capitalized(school);
}

/** The Casting time cell: the time without the trigger of a reaction, such as "1 reaction". */
export const timeText = (item: CompendiumItem) => (item.spell?.castingTime ?? "").split(",")[0].trim();

/** The Components cell: the letters V, S and M. */
export function componentsText(item: CompendiumItem): string {
  const c = item.spell?.components;
  return [c?.verbal && "V", c?.somatic && "S", c?.material && "M"].filter(Boolean).join(", ");
}

/** The units of a casting time, in the order of the times: the actions first, then the longer times by their minutes. */
const TIME_ORDER: [unit: RegExp, rank: (n: number) => number][] = [
  [/^bonus action/, () => 1],
  [/^reaction/, () => 2],
  [/^action/, () => 3],
  [/^minute/, (n) => 10 + n],
  [/^hour/, (n) => 10 + 60 * n],
  [/^day/, (n) => 10 + 1440 * n],
];

/** The rank of a time that the order does not know, such as "Special": after all the others. */
const UNKNOWN_TIME = Number.MAX_SAFE_INTEGER;

/**
 * The rank of a casting time in the order of the times: bonus action, reaction, action, then the longer times. A time
 * that the order does not know comes last. A spell with no time has no rank, so its empty cell comes first.
 */
export function timeRank(item: CompendiumItem): number | undefined {
  const text = timeText(item).toLowerCase();
  if (text === "") return undefined;
  const match = /^(\d+)\s+(.*)$/.exec(text);
  const unit = match && TIME_ORDER.find(([pattern]) => pattern.test(match[2]));
  return match && unit ? unit[1](Number(match[1])) : UNKNOWN_TIME;
}

/** The value of a column that sorts, as a text that sortItems compares with numeric order. Rows with the same value keep the order by name. */
export function spellSortValue(column: string): (item: CompendiumItem) => string {
  if (column === "level") return (item) => String(spellLevel(item) ?? "");
  if (column === "school") return schoolText;
  if (column === "time") return (item) => String(timeRank(item) ?? "");
  if (column === "source") return (item) => sourceName(item.source);
  return (item) => item.name;
}
