// The spell slot tables of the 2024 classes, by progression (ORC-229). A
// class names its progression in the hook `spellcasting`. The class tables
// of SRD 5.2.1 have the same numbers in their Spell Slots columns: a test
// compares them.
//
// `spellSlots` and `pactSlots` take the contributions of all the caster
// classes of a character, applying the Multiclass Spellcaster rule
// (SRD 5.2.1 p25 to p26).

/** How a class gets its slots: a full caster, a half caster with slots from level 1, or Pact Magic. */
export const PROGRESSIONS = ["full", "half", "pact"] as const;
export type SpellProgression = (typeof PROGRESSIONS)[number];

/** The Pact Magic slots: their number and their slot level. */
export interface PactSlots {
  count: number;
  level: number;
}

/** The progression of one caster class at its class level. */
export interface SlotContribution {
  class: string;
  progression: SpellProgression;
  level: number;
}

/** The spell levels: 1 to 9. */
const SPELL_LEVELS = 9;

/**
 * The slots of each class level, 1 to 20, from spell level 1 up. A missing
 * number is 0. Bard, Cleric, Druid, Sorcerer and Wizard (the Spell Slots
 * columns of their class tables in SRD 5.2.1).
 */
const FULL_CASTER: readonly (readonly number[])[] = [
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

/** Paladin and Ranger: two level 1 slots at level 1 (their class tables in SRD 5.2.1). */
const HALF_CASTER: readonly (readonly number[])[] = [
  [2],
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

/** Warlock Pact Magic: the number of slots (1 at 1, 2 at 2, 3 at 11, 4 at 17) and the slot level, up to 5 (the Warlock table in SRD 5.2.1). */
function pactAt(level: number): PactSlots {
  return { count: level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1, level: Math.min(5, Math.ceil(level / 2)) };
}

const isClassLevel = (level: number) => Number.isInteger(level) && level >= 1 && level <= 20;

/** The shared slots of one class at a class level, as nine numbers. Pact Magic gives none. */
export function classSpellSlots(progression: SpellProgression, level: number): number[] {
  const table = progression === "full" ? FULL_CASTER : progression === "half" ? HALF_CASTER : undefined;
  const row = table && isClassLevel(level) ? table[level - 1] : [];
  return Array.from({ length: SPELL_LEVELS }, (_, i) => row[i] ?? 0);
}

/** The Pact Magic slots of one class at a class level, or null for another progression. */
export function classPactSlots(progression: SpellProgression, level: number): PactSlots | null {
  return progression === "pact" && isClassLevel(level) ? pactAt(level) : null;
}

/** The highest spell level for which one class has slots at a class level, or 0. A class prepares spells up to it. */
export function highestSpellLevel(progression: SpellProgression, level: number): number {
  const pact = classPactSlots(progression, level);
  if (pact) return pact.level;
  return classSpellSlots(progression, level).findLastIndex((count) => count > 0) + 1;
}

/**
 * The combined spellcaster level for the Multiclass Spellcaster table (SRD
 * 5.2.1 p25 to p26): all full-caster levels plus half of all half-caster
 * levels rounded up, capped at 20. Pact Magic does not contribute.
 */
export function multiclassCasterLevel(contributions: readonly SlotContribution[]): number {
  let fullLevels = 0;
  let halfLevels = 0;
  for (const { progression, level } of contributions) {
    if (!isClassLevel(level)) continue;
    if (progression === "full") fullLevels += level;
    else if (progression === "half") halfLevels += level;
  }
  return Math.min(20, fullLevels + Math.ceil(halfLevels / 2));
}

/**
 * The shared spell slots of a character, as nine numbers (SRD 5.2.1 p25 to
 * p26). Single-class full and half casters match their class tables; multiple
 * Spellcasting classes combine via `multiclassCasterLevel`.
 */
export function spellSlots(contributions: readonly SlotContribution[]): number[] {
  return classSpellSlots("full", multiclassCasterLevel(contributions));
}

/** The Pact Magic slots of a character, apart from the shared slots, or null without Pact Magic. */
export function pactSlots(contributions: readonly SlotContribution[]): PactSlots | null {
  const levels = contributions.filter(({ progression }) => progression === "pact").map(({ level }) => level);
  return levels.length > 0 ? classPactSlots("pact", Math.max(...levels)) : null;
}
