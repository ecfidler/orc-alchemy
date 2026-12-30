// PROTOTYPE (ORC-639), throwaway: the creatures. The SRD ones come from the engine content, with the three wrong beasts of ORC-642 corrected here.

import srd from "../../../engine/content/srd51-monsters.json";
import { ordinal } from "../../src/engine/sheet-text.ts";

export interface Entry {
  name: string;
  description: string;
  notes?: string;
}
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type AbilityKey = (typeof ABILITIES)[number];

/** A creature. A homebrew creature can miss each part other than its key and its name. */
export interface Monster {
  key: string;
  name: string;
  size?: string;
  type?: string;
  subtypes?: string[];
  alignment?: string;
  armorClass?: number;
  armorNotes?: string;
  hitPoints?: { mean?: number; dieCount?: number; die?: number; modifier?: number };
  speed?: string;
  abilities?: Partial<Record<AbilityKey, number>>;
  savingThrows?: Partial<Record<AbilityKey, number>>;
  skills?: Record<string, number>;
  damageVulnerabilities?: string;
  damageResistances?: string;
  damageImmunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
  challenge?: number;
  traits?: Entry[];
  actions?: Entry[];
  reactions?: Entry[];
  description?: string;
  /** The pack of a homebrew creature. */
  pack?: string;
}

const FIXES: Record<string, Partial<Monster>> = {
  "giant-weasel": { challenge: 0.125 },
  "reef-shark": { challenge: 0.5 },
  "black-bear": {
    actions: [
      { name: "Multiattack", description: "The bear makes two attacks: one with its bite and one with its claws." },
      { name: "Bite", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) piercing damage." },
      { name: "Claws", description: "Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) slashing damage." },
    ],
  },
};

const raw = (srd as unknown as { monsters: Record<string, Monster> | Monster[] }).monsters;
export const SRD: Monster[] = (Array.isArray(raw) ? raw : Object.values(raw)).map((m) => ({ ...m, ...FIXES[m.key] }));

/** An invented homebrew beast that misses parts: no armor class, no Hit Dice, no saves, no senses, no languages and no challenge rating. */
export const LANTERN_MOTH: Monster = {
  key: "lantern-moth",
  name: "Lantern Moth",
  size: "small",
  type: "beast",
  hitPoints: { mean: 9 },
  speed: "10 ft., fly 40 ft.",
  abilities: { str: 6, dex: 15, con: 10, int: 2, wis: 13, cha: 8 },
  traits: [{ name: "Glow", description: "The moth sheds dim light in a 10-foot radius. It can stop or start the light on its turn." }],
  pack: "Marsh Creatures",
};

/** The two forms that the invented circle of the prototype gives. */
export const CIRCLE_FORMS: Monster[] = SRD.filter((m) => m.key === "air-elemental" || m.key === "water-elemental");

export const ALL: Monster[] = [...SRD, LANTERN_MOTH];
export const monsterOf = (key: string | null): Monster | undefined => ALL.find((m) => m.key === key);

const has = (word: string) => (m: Monster) => new RegExp(`\\b${word} \\d`, "i").test(m.speed ?? "");
export const climbs = has("climb");
export const flies = has("fly");
export const swims = has("swim");
export const MOVES = [
  ["Climbs", climbs],
  ["Flies", flies],
  ["Swims", swims],
] as const;

/** "1/4", "17", or "--" for a creature with no challenge rating. */
export const crText = (cr: number | undefined) => (cr === undefined ? "--" : cr === 0.125 ? "1/8" : cr === 0.25 ? "1/4" : cr === 0.5 ? "1/2" : String(cr));

const XP: Record<string, number> = {
  "0": 10,
  "0.125": 25,
  "0.25": 50,
  "0.5": 100,
  "1": 200,
  "2": 450,
  "3": 700,
  "4": 1100,
  "5": 1800,
  "6": 2300,
  "7": 2900,
  "8": 3900,
  "9": 5000,
  "10": 5900,
  "11": 7200,
  "12": 8400,
  "13": 10000,
  "14": 11500,
  "15": 13000,
  "16": 15000,
  "17": 18000,
  "18": 20000,
  "19": 22000,
  "20": 25000,
  "21": 33000,
  "22": 41000,
  "23": 50000,
  "24": 62000,
  "30": 155000,
};
/** "1/4 (50 XP)". */
export const challengeText = (cr: number) => (XP[cr] === undefined ? crText(cr) : `${crText(cr)} (${XP[cr].toLocaleString("en-US")} XP)`);

const words = (text: string) => text.replace(/-/g, " ");
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
export const modifier = (score: number) => Math.floor((score - 10) / 2);

/** "Medium beast, unaligned". */
export const kindLine = (m: Monster) =>
  [cap([m.size, m.type && words(m.type)].filter(Boolean).join(" ")) + (m.subtypes?.length ? ` (${m.subtypes.join(", ")})` : ""), m.alignment]
    .filter(Boolean)
    .join(", ");

/** "2d8 + 2", or "" with no Hit Dice. */
export const diceText = ({ dieCount, die, modifier: more }: NonNullable<Monster["hitPoints"]>) =>
  !dieCount || !die ? "" : `${dieCount}d${die}${more ? ` ${more < 0 ? "−" : "+"} ${Math.abs(more)}` : ""}`;

export const ABILITY_WORD: Record<AbilityKey, string> = { str: "Str", dex: "Dex", con: "Con", int: "Int", wis: "Wis", cha: "Cha" };
const listed = (pairs: [string, number][]) => pairs.map(([name, n]) => `${name} ${signed(n)}`).join(", ");

/** The one-line facts of the stat block after the ability scores, in the order of the SRD. A missing part has no line. */
export function factLines(m: Monster): [label: string, value: string][] {
  const saves = ABILITIES.flatMap((a): [string, number][] => (m.savingThrows?.[a] === undefined ? [] : [[ABILITY_WORD[a], m.savingThrows[a]!]]));
  const skills = Object.entries(m.skills ?? {}).map(([k, n]): [string, number] => [k === "sleight-of-hand" ? "Sleight of Hand" : cap(k), n]);
  // With no senses in the record, the app calculates the passive Perception from Wisdom.
  const wis = m.abilities?.wis;
  const senses = m.senses ?? (wis === undefined ? undefined : `passive Perception ${10 + modifier(wis)}`);
  const lines: [string, string | undefined][] = [
    ["Saving throws", listed(saves)],
    ["Skills", listed(skills)],
    ["Damage vulnerabilities", m.damageVulnerabilities],
    ["Damage resistances", m.damageResistances],
    ["Damage immunities", m.damageImmunities],
    ["Condition immunities", m.conditionImmunities],
    ["Senses", senses],
    ["Languages", m.languages],
    ["Challenge", m.challenge === undefined ? undefined : challengeText(m.challenge)],
  ];
  return lines.flatMap(([label, value]): [string, string][] => (value ? [[label, value]] : []));
}

/** The name of a trait or an action with its limit: "Web (Recharge 5–6)". The SRD data has a period after one name. */
export const entryName = ({ name, notes }: Entry) => `${name.replace(/\.$/, "")}${notes ? ` (${notes})` : ""}`;

/** "4th". */
export const nth = ordinal;
