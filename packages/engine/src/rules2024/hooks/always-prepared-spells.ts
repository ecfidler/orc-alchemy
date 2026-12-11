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
import type { Key, OptionModifier, Reader } from "../../core/modifiers.ts";
import { option, selection } from "../../core/template.ts";
import { Ability, ContentReference } from "../../format/schema.ts";
import { ABILITY_NAMES } from "../abilities.ts";
import { type Ability as AbilityKey, type Built2024, m } from "../built.ts";
import { unique } from "../record-values.ts";
import { SPELL_NUMBER_DEPS, spellMarks, spellNumbers } from "../spellcasting.ts";
import { compileSpellUses, defineHook, SpellUses } from "./hook.ts";

const Spell = z.strictObject({
  spell: ContentReference,
  /** The character level, or with `class` the class level, from which the trait gives the spell. */
  level: z.int().min(1).max(20).default(1),
  /** True when the trait lets the character cast the spell at will without a spell slot. */
  atWill: z.boolean().optional(),
  /** The casts without a spell slot: a positive integer, `"proficiency-bonus"`, or a numeric `Value`. */
  uses: SpellUses.optional(),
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
    const compiled = spells.map((entry, i) => ({
      ...entry,
      uses: entry.uses ? compileSpellUses(entry.uses, call, ["effects", "args", "spells", i, "uses", "amount"]) : undefined,
    }));
    const modifiers = (ability: AbilityKey): OptionModifier<Built2024>[] =>
      compiled.map(({ spell, level, atWill, uses }) =>
        m.push(
          "spells",
          (q) => ({
            spell,
            ...spellMarks(call.content, spell),
            source: call.record,
            ability,
            ...spellNumbers(q, ability),
            ...(atWill ? { atWill: true as const } : {}),
            ...(uses ? { uses: uses.resolve(q) } : {}),
          }),
          { deps: unique<Key<Built2024>>([levelDep, ...SPELL_NUMBER_DEPS, ...(uses?.deps ?? [])]), when: (q) => levelOf(q) >= level },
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
