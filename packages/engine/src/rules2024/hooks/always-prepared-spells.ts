// The hook `always-prepared-spells`: the spells of a trait, such as Elven
// Lineage (SRD 5.2.1 p84 to p86). Each spell comes at a character level and
// is always prepared. The player chooses the spellcasting ability of the
// trait when they choose the trait, so with more than one ability the hook
// opens that choice. A spell can have casts without a spell slot.
//
// A value of the content format cannot be an object, so the spell entry of
// the sheet needs a hook. The spells do not count against the prepared count
// of a class, and a class does not offer them (ORC-229).
//
// The level of a spell is a character level, as for a species trait. With
// the argument `class`, it is a level of that class, as for the domain
// spells of a subclass (ORC-232): a multiclass character gets them at the
// class level of the table, not before (SRD 5.2.1 p40).

import { z } from "zod";
import type { OptionModifier, Reader } from "../../core/modifiers.ts";
import { option, selection } from "../../core/template.ts";
import { Ability, ContentReference, Recovery } from "../../format/schema.ts";
import { ABILITY_NAMES } from "../abilities.ts";
import { type Ability as AbilityKey, type Built2024, m } from "../built.ts";
import { SPELL_NUMBER_DEPS, spellMarks, spellNumbers } from "../spellcasting.ts";
import { defineHook } from "./hook.ts";

const Spell = z.strictObject({
  spell: ContentReference,
  /** The character level, or with `class` the class level, from which the trait gives the spell. */
  level: z.int().min(1).max(20).default(1),
  /** The casts without a spell slot: a number, or the Proficiency Bonus. */
  uses: z.strictObject({ amount: z.union([z.int().min(1), z.literal("proficiency-bonus")]), recover: z.array(Recovery).min(1) }).optional(),
});

export const alwaysPreparedSpellsHook = defineHook({
  name: "always-prepared-spells",
  args: z.strictObject({
    /** The abilities that the player can choose for the spells. One ability is no choice. */
    abilities: z.array(Ability).min(1),
    spells: z.array(Spell).min(1),
    /** The class whose level gates the spells, for example `srd52:cleric`. Without it, the character level gates them. */
    class: ContentReference.optional(),
  }),
  apply: ({ abilities, spells, class: classRef }, call) => {
    const [levelOf, levelDep]: [(q: Reader<Built2024>) => number, "totalLevel" | "classLevels"] =
      classRef === undefined ? [(q) => q("totalLevel"), "totalLevel"] : [(q) => q("classLevels")[classRef] ?? 0, "classLevels"];
    const modifiers = (ability: AbilityKey): OptionModifier<Built2024>[] =>
      spells.map(({ spell, level, uses }) =>
        m.push(
          "spells",
          (q) => ({
            spell,
            ...spellMarks(call.content, spell),
            source: call.record,
            ability,
            ...spellNumbers(q, ability),
            ...(uses ? { uses: { amount: uses.amount === "proficiency-bonus" ? q("proficiencyBonus") : uses.amount, recover: uses.recover } } : {}),
          }),
          { deps: [levelDep, ...SPELL_NUMBER_DEPS], when: (q) => levelOf(q) >= level },
        ),
      );
    if (abilities.length === 1) return { modifiers: modifiers(abilities[0]), selections: [] };
    return {
      modifiers: [],
      selections: [
        selection<Built2024>({
          name: "Spellcasting Ability",
          options: abilities.map((ability) => option<Built2024>({ key: ability, name: ABILITY_NAMES[ability], modifiers: modifiers(ability) })),
        }),
      ],
    };
  },
});
