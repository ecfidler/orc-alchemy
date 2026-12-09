// The spellbook rules beyond the base `spellcasting` hook (ORC-254, SRD 5.2.1
// p77 to p82): extra spells added to a class spellbook (Evocation Savant),
// replacing prepared spells from the spellbook on a Short Rest (Memorize
// Spell), and spells chosen from the spellbook that are always prepared with
// free casts (Spell Mastery and Signature Spells).

import { nameToKey, type OptionParts, option, selection } from "../core/template.ts";
import type { SPELL_SCHOOLS } from "../format/schema.ts";
import { ADD_ORDER, type Built2024, m, type Recovery } from "./built.ts";
import { type Content, findRecord, recordsOf } from "./content.ts";
import { RecordError } from "./record-values.ts";
import { CLASS_LEVELS, inSpellbook, leveledSpellSelections, SPELL_NUMBER_DEPS, spellbookOption, spellMarks, spellNumbers } from "./spellcasting.ts";

export type SpellSchool = (typeof SPELL_SCHOOLS)[number];

export interface SpellbookSpellsArgs {
  name: string;
  school?: SpellSchool;
  /** `[classLevel, totalCount]` pairs, lowest class level first. */
  counts: readonly (readonly [number, number])[];
}

export interface SpellbookAlwaysPreparedArgs {
  name: string;
  count: number;
  level: number;
  castingTime?: string;
  atWill: boolean;
  uses?: { amount: number | "proficiency-bonus"; recover: readonly Recovery[] };
}

/** The count for `level` from sorted `[classLevel, count]` steps, or 0 below the first step. */
function stepCount(counts: readonly (readonly [number, number])[], level: number): number {
  let count = 0;
  for (const [at, value] of counts) if (level >= at) count = value;
  return count;
}

/**
 * Extra spells added to a class's spellbook at class levels, for example
 * Evocation Savant (SRD 5.2.1 p82): increases `spellbook.count` by the step
 * count at the class level, and opens a selection of class spells (filtered
 * by `school` when given) stored at its own ref under the class.
 */
export function spellbookSpellsParts(content: Content, classRef: string, { name, school, counts }: SpellbookSpellsArgs): OptionParts<Built2024> {
  if (!findRecord(content, "classes", classRef)) {
    throw new RecordError(classRef, ["effects"], `no class "${classRef}" is loaded for spellbook spells`);
  }
  const options = recordsOf(content, "spells")
    .filter(({ record: spell }) => spell.classes.includes(classRef) && spell.level > 0 && (!school || spell.school === school))
    .map(({ reference, record: spell }) => spellbookOption(classRef, reference, spell));
  return {
    modifiers: [
      m.update(
        "spellcasting",
        (entries, q) => {
          const extra = stepCount(counts, q("classLevels")[classRef] ?? 0);
          if (extra === 0) return entries;
          return entries.map((entry) =>
            entry.class === classRef && entry.spellbook ? { ...entry, spellbook: { ...entry.spellbook, count: entry.spellbook.count + extra } } : entry,
          );
        },
        { deps: ["classLevels"], order: ADD_ORDER, name },
      ),
    ],
    selections: leveledSpellSelections(
      classRef,
      nameToKey(name),
      name,
      CLASS_LEVELS.map((level) => stepCount(counts, level)),
      options,
    ),
  };
}

/**
 * Lets a spellbook caster replace `count` prepared spells from their
 * spellbook on a Short Rest, as with Memorize Spell (SRD 5.2.1 p79).
 */
export function memorizeSpellParts(content: Content, classRef: string, count: number, name: string): OptionParts<Built2024> {
  if (!findRecord(content, "classes", classRef)) {
    throw new RecordError(classRef, ["effects"], `no class "${classRef}" is loaded for Memorize Spell`);
  }
  return {
    modifiers: [
      m.update(
        "spellcasting",
        (entries) =>
          entries.map((entry) =>
            entry.class === classRef && entry.spellbook
              ? { ...entry, spellbook: { ...entry.spellbook, shortRestPreparedSwap: entry.spellbook.shortRestPreparedSwap + count } }
              : entry,
          ),
        { order: ADD_ORDER, name },
      ),
    ],
    selections: [],
  };
}

/**
 * A choice of `count` spells of `level` from a class's spellbook (optionally
 * with a required `castingTime`) that are always prepared and gain free casts:
 * at will (Spell Mastery, SRD 5.2.1 p79) or with `uses` (Signature Spells, p80).
 */
export function spellbookAlwaysPreparedParts(
  content: Content,
  recordRef: string,
  classRef: string,
  { name, count, level, castingTime, atWill, uses }: SpellbookAlwaysPreparedArgs,
): OptionParts<Built2024> {
  if (!findRecord(content, "classes", classRef)) {
    throw new RecordError(classRef, ["effects"], `no class "${classRef}" is loaded for spellbook mastery`);
  }
  const options = recordsOf(content, "spells")
    .filter(({ record: spell }) => spell.classes.includes(classRef) && spell.level === level && (!castingTime || spell.castingTime === castingTime))
    .map(({ reference, record: spell }) =>
      option<Built2024>({
        key: reference,
        name: spell.name,
        modifiers: [
          m.push(
            "spells",
            (q) => {
              const ability = q("spellcasting").find((entry) => entry.class === classRef)?.ability ?? "int";
              return {
                spell: reference,
                ...spellMarks(content, reference),
                source: recordRef,
                ability,
                ...spellNumbers(q, ability),
                ...(atWill ? { atWill: true as const } : {}),
                ...(uses ? { uses: { amount: uses.amount === "proficiency-bonus" ? q("proficiencyBonus") : uses.amount, recover: uses.recover } } : {}),
              };
            },
            { deps: ["spellcasting", ...SPELL_NUMBER_DEPS], name },
          ),
        ],
        prereqs: [{ label: "In your spellbook", canChoose: (built) => inSpellbook(built, classRef, reference), hideIfFail: true }],
      }),
    );

  return {
    modifiers: [],
    selections: [selection<Built2024>({ name, min: count, max: count, multiselect: count > 1, tags: ["spells"], options })],
  };
}
