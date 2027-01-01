// Core 2014 (SRD 5.1) constants, scalar types, and pure math helpers
// (ORC-539, ORC-527, ORC-528).

import type { z } from "zod";
import { ABILITY_KEYS, type Size as SizeSchema, type SKILL_KEYS } from "../format/schema.ts";

/** Six ability keys in standard 5e order. */
export const ABILITIES_2014 = ABILITY_KEYS;
export type Ability2014 = (typeof ABILITIES_2014)[number];

/** Creature sizes in SRD 5.1. */
export type Size2014 = z.infer<typeof SizeSchema>;

/** Score map for all six abilities. */
export type AbilityScores2014 = Readonly<Record<Ability2014, number>>;

/** All 18 SRD 5.1 skills mapped to their governing ability. */
export const SKILLS_2014 = {
  acrobatics: "dex",
  "animal-handling": "wis",
  arcana: "int",
  athletics: "str",
  deception: "cha",
  history: "int",
  insight: "wis",
  intimidation: "cha",
  investigation: "int",
  medicine: "wis",
  nature: "int",
  perception: "wis",
  performance: "cha",
  persuasion: "cha",
  religion: "int",
  "sleight-of-hand": "dex",
  stealth: "dex",
  survival: "wis",
} as const satisfies Record<(typeof SKILL_KEYS)[number], Ability2014>;
export type Skill2014 = keyof typeof SKILLS_2014;

/** Standard Array for 2014 ability generation. */
export const STANDARD_ARRAY_2014 = [15, 14, 13, 12, 10, 8] as const;

/** Point-buy cost table for scores 8 through 15. */
export const POINT_COSTS_2014: Readonly<Record<number, number>> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

/** Total point budget for 2014 point buy. */
export const POINT_BUDGET_2014 = 27;

/** Default cap for Ability Score Improvements unless a feature raises it. */
export const ABILITY_CAP_2014 = 20;

/** Minimum valid manual/clamped ability score. */
export const MIN_ABILITY_SCORE = 1;

/** Maximum valid manual/clamped ability score. */
export const MAX_ABILITY_SCORE = 30;

/** Maximum total character level in 2014 rules. */
export const MAX_CHARACTER_LEVEL_2014 = 20;

/** The attunement limit of SRD 5.1. The engine does not apply it: the app marks a count above it (ORC-571). */
export const MAX_ATTUNED_ITEMS_2014 = 3;

/** The 8 SRD 5.1 spellcasting class keys. */
export const SPELLCASTER_CLASSES_2014 = ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer", "warlock", "wizard"] as const;

/** Standard 2014 cantrip scaling thresholds (levels 1, 5, 11, 17). */
export const DEFAULT_CANTRIP_TIERS_2014 = [1, 5, 11, 17] as const;

/** All six SRD 5.1 Belt of Giant Strength item keys. */
export const BELT_OF_GIANT_STRENGTH_KEYS = [
  "belt-of-hill-giant-strength",
  "belt-of-stone-giant-strength",
  "belt-of-frost-giant-strength",
  "belt-of-fire-giant-strength",
  "belt-of-cloud-giant-strength",
  "belt-of-storm-giant-strength",
] as const;

/** Five standard coinage denominations. */
export const COIN_KEYS = ["cp", "sp", "ep", "gp", "pp"] as const;
export type CoinType = (typeof COIN_KEYS)[number];

export const isCoinKey = (key: string): key is CoinType => (COIN_KEYS as readonly string[]).includes(key);

/** Five non-negative integer coin counts. */
export interface Coins {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

/** Gold-piece exchange rate of each coin type (ORC-528). */
export const COIN_GP: Readonly<Record<CoinType, number>> = {
  cp: 0.01,
  sp: 0.1,
  ep: 0.5,
  gp: 1,
  pp: 10,
};

/** Fifty coins of any type weigh 1 lb. */
export const COINS_PER_POUND = 50;

/** Carrying-capacity multiplier by creature size (ORC-528). */
export const CARRY_SIZE_FACTORS: Readonly<Record<Size2014, number>> = {
  tiny: 0.5,
  small: 1,
  medium: 1,
  large: 2,
  huge: 4,
  gargantuan: 8,
};

/** Movement speed modes in 2014 rules. */
export const SPEED_KINDS_2014 = ["walk", "climb", "swim", "fly", "burrow"] as const;
export type SpeedKind2014 = (typeof SPEED_KINDS_2014)[number];
export type SpecialSpeedKind2014 = Exclude<SpeedKind2014, "walk">;

/** How Hit Points after level 1 are calculated. */
export type HitPointsMethod2014 = "average" | "rolled";

/** The keys of the damage types, as the catalog `damageTypes` of the SRD has them. */
export const DAMAGE_TYPES_2014: readonly string[] = [
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
];

/** Unarmored or natural-armor AC calculation formula. */
export interface ArmorClassFormula2014 {
  key: string;
  name: string;
  base: number;
  abilities: readonly Ability2014[];
  /** False when the formula does not work with a shield (for example Monk Unarmored Defense). */
  shield: boolean;
}

/** Standard unarmored calculation: 10 + Dexterity modifier. */
export const UNARMORED_2014: ArmorClassFormula2014 = {
  key: "unarmored",
  name: "Unarmored (10 + DEX)",
  base: 10,
  abilities: ["dex"],
  shield: true,
};

/** Lizardfolk Natural Armor: 13 + Dexterity modifier, allows shield. */
export const NATURAL_ARMOR_LIZARDFOLK: ArmorClassFormula2014 = {
  key: "natural-armor-lizardfolk",
  name: "Natural Armor (13 + DEX)",
  base: 13,
  abilities: ["dex"],
  shield: true,
};

/** Tortle Natural Armor: flat 17, allows shield. */
export const NATURAL_ARMOR_TORTLE: ArmorClassFormula2014 = {
  key: "natural-armor-tortle",
  name: "Natural Armor (17)",
  base: 17,
  abilities: [],
  shield: true,
};

/** The proficiency bonus of a character level: 2, and 1 more at each 4 levels. */
export const proficiencyBonusAt2014 = (level: number): number => 2 + Math.floor((Math.max(level, 1) - 1) / 4);

/** Computes the 5e ability modifier for `score`. */
export function abilityModifier2014(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Creates an `AbilityScores2014` map from a generator function. */
export function forEachAbility2014(fn: (ability: Ability2014) => number): AbilityScores2014 {
  return Object.fromEntries(ABILITIES_2014.map((ability) => [ability, fn(ability)])) as AbilityScores2014;
}

/** Clamps a numeric ability score to the valid 1..30 range. */
export function clampAbilityScore(score: number): number {
  return Math.min(MAX_ABILITY_SCORE, Math.max(MIN_ABILITY_SCORE, Math.trunc(score)));
}

/** Average Hit Points gained per level after level 1: `die / 2 + 1`. */
export function averageHitPoints2014(die: number): number {
  return die / 2 + 1;
}

/** Total 2014 point-buy cost of `scores`, or `null` if any score is outside 8..15. */
export function pointCost2014(scores: AbilityScores2014): number | null {
  let total = 0;
  for (const ability of ABILITIES_2014) {
    const cost = POINT_COSTS_2014[scores[ability]];
    if (cost === undefined) return null;
    total += cost;
  }
  return total;
}

/** Rolls 4d6 and drops the lowest die, returning a score from 3 to 18. */
export function roll4d6DropLowest(random: () => number = Math.random): number {
  const rolls = [0, 1, 2, 3].map(() => Math.floor(random() * 6) + 1);
  rolls.sort((a, b) => a - b);
  return rolls[1] + rolls[2] + rolls[3];
}

/** Rolls a full 6-ability score set using 4d6 drop lowest. */
export function rollAbilityScoreSet2014(random: () => number = Math.random): AbilityScores2014 {
  return forEachAbility2014(() => roll4d6DropLowest(random));
}
