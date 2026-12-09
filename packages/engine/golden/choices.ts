// The choices and spell helpers that several golden characters share: the
// Ability Score Improvement feat (SRD 5.2.1 p87), the level options of a
// class, and expected spell marks and numbers.

import type { StrictOption, StrictSelection } from "../src/core/entity.ts";
import type { ClassSpell, SpellNumbers } from "../src/rules2024/spellcasting.ts";

const asi = (increase: StrictOption): StrictOption => ({ key: "srd52:ability-score-improvement", selections: [{ key: "increase", option: increase }] });

/** The Ability Score Improvement feat: +2 to one ability. */
export const plusTwo = (ability: string) => asi({ key: "two", selections: [{ key: "ability", option: { key: ability } }] });

/** The Ability Score Improvement feat: +1 to each of two abilities. */
export const plusOneAndOne = (first: string, second: string) =>
  asi({ key: "one-and-one", selections: [{ key: "abilities", options: [{ key: first }, { key: second }] }] });

/** The options `level-1` to `level-<level>` of a class, each with the choices of that level. */
export function classLevels(level: number, choicesAt: (n: number) => StrictSelection[]): StrictOption[] {
  return Array.from({ length: level }, (_, i): StrictOption => {
    const choices = choicesAt(i + 1);
    return { key: `level-${i + 1}`, ...(choices.length ? { selections: choices } : {}) };
  });
}

/** A spell with its marks from its SRD 5.2.1 description (p107 to p175): its level, Concentration, and Ritual. */
export const spellMarks = (key: string, name: string, level: number, concentration = false, ritual = false): ClassSpell => ({
  spell: `srd52:${key}`,
  name,
  level,
  ritual,
  concentration,
});

/** StrictOption entries for a list of ClassSpell objects, keyed by each spell's reference. */
export const spellOptions = (spells: readonly ClassSpell[]): StrictOption[] => spells.map((spell) => ({ key: spell.spell }));

/** StrictOption entries for a list of bare SRD keys, prefixed with `srd52:`. */
export const keyOptions = (keys: readonly string[]): StrictOption[] => keys.map((key) => ({ key: `srd52:${key}` }));

/** Spell save DC (8 + ability modifier + PB) and spell attack bonus (ability modifier + PB) (SRD 5.2.1 p106, p23). */
export const spellNumbers = (abilityModifier: number, proficiency: number): SpellNumbers => ({
  saveDc: 8 + abilityModifier + proficiency,
  attackBonus: abilityModifier + proficiency,
});
