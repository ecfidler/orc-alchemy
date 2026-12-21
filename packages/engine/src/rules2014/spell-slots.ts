// 2014 (SRD 5.1) spell slot tables, Pact Magic table, multiclass caster
// calculation, spells-known delta schedules, and subclass spell unlock levels
// (ORC-540, docs/design/2014-engine.md § Spellcasting and cantrip attacks).

/** Spell slot progressions in 2014 5e: full, half (Paladin/Ranger), third (EK/AT), or Pact Magic (Warlock). */
export const SPELL_PROGRESSIONS_2014 = ["full", "half", "third", "pact"] as const;
export type SpellProgression2014 = (typeof SPELL_PROGRESSIONS_2014)[number];

/** Warlock Pact Magic slots: count and slot level (1 to 5), tracked separately from shared spell slots. */
export interface PactSlots2014 {
  count: number;
  level: number;
}

/** One caster class's contribution to spell slot calculations. */
export interface SlotContribution2014 {
  classKey: string;
  progression: SpellProgression2014;
  level: number;
}

const SPELL_LEVELS = 9;

/** Full-caster spell slots (levels 1 to 20): Bard, Cleric, Druid, Sorcerer, Wizard, and Multiclass table. */
const FULL_CASTER_2014: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Half-caster spell slots (levels 1 to 20): Paladin and Ranger unlock Spellcasting at level 2. */
const HALF_CASTER_2014: readonly (readonly number[])[] = [
  [],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

/** Third-caster spell slots (levels 1 to 20): Eldritch Knight and Arcane Trickster unlock at level 3. */
const THIRD_CASTER_2014: readonly (readonly number[])[] = [
  [],
  [],
  [2],
  [3],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
];

/** Warlock Pact Magic slots by Warlock class level (index 0 = level 1 .. index 19 = level 20). */
export const PACT_SLOTS_2014: readonly PactSlots2014[] = [
  { count: 1, level: 1 },
  { count: 2, level: 1 },
  { count: 2, level: 2 },
  { count: 2, level: 2 },
  { count: 2, level: 3 },
  { count: 2, level: 3 },
  { count: 2, level: 4 },
  { count: 2, level: 4 },
  { count: 2, level: 5 },
  { count: 2, level: 5 },
  { count: 3, level: 5 },
  { count: 3, level: 5 },
  { count: 3, level: 5 },
  { count: 3, level: 5 },
  { count: 3, level: 5 },
  { count: 3, level: 5 },
  { count: 4, level: 5 },
  { count: 4, level: 5 },
  { count: 4, level: 5 },
  { count: 4, level: 5 },
];

/** Spells-known delta schedules by starting spellcasting level (1, 2, or 3). */
export const SCHEDULES: Readonly<Record<1 | 2 | 3, Readonly<Record<number, number>>>> = {
  1: { 1: 2, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 13: 1, 15: 1, 17: 1 },
  2: { 2: 2, 3: 1, 5: 1, 7: 1, 9: 1, 11: 1, 13: 1, 15: 1, 17: 1, 19: 1 },
  3: { 3: 3, 4: 1, 7: 1, 8: 1, 10: 1, 11: 1, 13: 1, 14: 1, 16: 1, 19: 1, 20: 1 },
};

/** Class levels at which subclass bonus spells unlock for Cleric, Paladin, and Warlock. */
export const SUBCLASS_SPELL_LEVELS: Readonly<Record<"cleric" | "paladin" | "warlock", readonly number[]>> = {
  cleric: [1, 3, 5, 7, 9],
  paladin: [3, 5, 9, 13, 17],
  warlock: [1, 3, 5, 7, 9],
};

function isClassLevel(level: number): boolean {
  return Number.isInteger(level) && level >= 1 && level <= 20;
}

/** Minimum class level required to unlock Spellcasting / Pact Magic for `progression`. */
export function spellcastingStartLevel2014(progression: SpellProgression2014): number {
  if (progression === "half") return 2;
  if (progression === "third") return 3;
  return 1;
}

function hasUnlockedSpellcasting(progression: SpellProgression2014, level: number): boolean {
  return isClassLevel(level) && level >= spellcastingStartLevel2014(progression);
}

/** Single-class Spellcasting slots (9 levels) for `progression` at `level`. Pact Magic returns all zeros. */
export function classSpellSlots2014(progression: SpellProgression2014, level: number): number[] {
  const table = progression === "full" ? FULL_CASTER_2014 : progression === "half" ? HALF_CASTER_2014 : progression === "third" ? THIRD_CASTER_2014 : undefined;
  const row = table && isClassLevel(level) ? table[level - 1] : [];
  return Array.from({ length: SPELL_LEVELS }, (_, i) => row[i] ?? 0);
}

/** Pact Magic slots for `progression` at `level`, or `null` when not Pact Magic. */
export function classPactSlots2014(progression: SpellProgression2014, level: number): PactSlots2014 | null {
  if (progression !== "pact" || !isClassLevel(level)) return null;
  const entry = PACT_SLOTS_2014[level - 1];
  return { count: entry.count, level: entry.level };
}

/** Highest spell level for which `progression` grants slots at `level` (0 if none). */
export function highestSpellLevel2014(progression: SpellProgression2014, level: number): number {
  const pact = classPactSlots2014(progression, level);
  if (pact) return pact.level;
  return classSpellSlots2014(progression, level).findLastIndex((count) => count > 0) + 1;
}

/**
 * 2014 multiclass caster level (PHB p.164): full caster levels plus
 * `Math.floor(half / 2)` plus `Math.floor(third / 3)`, capped at 20.
 * Pact Magic does not contribute.
 */
export function multiclassCasterLevel2014(contributions: readonly SlotContribution2014[]): number {
  let full = 0;
  let half = 0;
  let third = 0;
  for (const { progression, level } of contributions) {
    if (!hasUnlockedSpellcasting(progression, level)) continue;
    if (progression === "full") full += level;
    else if (progression === "half") half += level;
    else if (progression === "third") third += level;
  }
  return Math.min(20, full + Math.floor(half / 2) + Math.floor(third / 3));
}

/**
 * Shared 2014 Spellcasting slots (levels 1 to 9), separate from Pact Magic.
 * A single Spellcasting class uses its own progression table; two or more
 * unlocked Spellcasting classes combine via `multiclassCasterLevel2014`.
 */
export function spellSlots2014(contributions: readonly SlotContribution2014[]): number[] {
  const active = contributions.filter((c) => c.progression !== "pact" && hasUnlockedSpellcasting(c.progression, c.level));
  if (active.length === 0) return Array.from({ length: SPELL_LEVELS }, () => 0);
  if (active.length === 1) return classSpellSlots2014(active[0].progression, active[0].level);
  return classSpellSlots2014("full", multiclassCasterLevel2014(active));
}

/** Pact Magic slots for a character, kept separate from shared `spellSlots`, or `null`. */
export function pactSlots2014(contributions: readonly SlotContribution2014[]): PactSlots2014 | null {
  const levels = contributions.filter((c) => c.progression === "pact" && isClassLevel(c.level)).map((c) => c.level);
  return levels.length > 0 ? classPactSlots2014("pact", Math.max(...levels)) : null;
}
