// The shared spellcasting rules of the 2024 classes (ORC-229, SRD 5.2.1 p104
// to p105). The hook `spellcasting` of a class calls `spellcastingParts`.
//
// Each caster class has one entry in `spellcasting`: its ability, its save DC
// and attack bonus, its counts from the class table at its class level, and
// its chosen cantrips and prepared spells. The counts do not depend on an
// ability modifier. The spells of the class list are the spell records whose
// `classes` name the class, in every loaded pack. The slots are in
// spell-slots.ts.
//
// The cantrips and the prepared spells are two selections of the class. A
// spell that the character always has prepared, from a species, a feat or a
// subclass, is in `spells`. It is not an option, and it does not count
// against the counts. The rules for a change of the lists are data of the
// class: the entity stores only the current lists.

import type { Reader } from "../core/modifiers.ts";
import { type Option, type OptionParts, option, type Prereq, type Selection, selection } from "../core/template.ts";
import { parseReference } from "../format/keys.ts";
import type { SpellRecord } from "../format/schema.ts";
import { type Ability, ADD_ORDER, type Built2024, m } from "./built.ts";
import { type Content, findRecord, recordsOf } from "./content.ts";
import { RecordError } from "./record-values.ts";
import { highestSpellLevel, type SpellProgression } from "./spell-slots.ts";

/**
 * When a player can change a list: one spell on each class level, one spell
 * after a Long Rest, or any spells after a Long Rest (SRD 5.2.1 p104).
 */
export const SPELL_CHANGES = ["level-one", "long-rest-one", "long-rest-any"] as const;
export type SpellChange = (typeof SPELL_CHANGES)[number];

/** The values of a spell record that the sheet shows next to the spell. */
export interface SpellMarks {
  name: string;
  /** 0 for a cantrip. */
  level: number;
  ritual: boolean;
  concentration: boolean;
}

/** A cantrip or a prepared spell of a class. */
export interface ClassSpell extends SpellMarks {
  /** The spell reference, for example `srd52:fire-bolt`. */
  spell: string;
}

/** The spell save DC and the spell attack bonus of one spellcasting ability (SRD 5.2.1 p104). */
export interface SpellNumbers {
  /** 8 + the ability modifier + the Proficiency Bonus. */
  saveDc: number;
  /** The ability modifier + the Proficiency Bonus. */
  attackBonus: number;
}

/** The values that `spellNumbers` reads: put them in the `deps` of a modifier that calls it. */
export const SPELL_NUMBER_DEPS = ["abilityModifiers", "proficiencyBonus"] as const;

/** The spell save DC and the spell attack bonus of `ability`, for a class or a trait. */
export function spellNumbers(q: Reader<Built2024>, ability: Ability): SpellNumbers {
  const modifier = q("abilityModifiers")[ability];
  const proficiency = q("proficiencyBonus");
  return { saveDc: 8 + modifier + proficiency, attackBonus: modifier + proficiency };
}

/** The spellcasting of one caster class. */
export interface ClassSpellcasting extends SpellNumbers {
  /** The class reference. */
  class: string;
  /** The class level. */
  level: number;
  ability: Ability;
  progression: SpellProgression;
  /** The Cantrips column of the class table at the class level. */
  cantripCount: number;
  /** The Prepared Spells column of the class table at the class level. */
  preparedCount: number;
  /** The highest spell level that the class can prepare: the highest level of its own slots, or 0. */
  maxSpellLevel: number;
  cantripChange: SpellChange;
  preparedChange: SpellChange;
  cantrips: readonly ClassSpell[];
  prepared: readonly ClassSpell[];
}

/** The arguments of the hook `spellcasting`. */
export interface SpellcastingArgs {
  ability: Ability;
  progression: SpellProgression;
  cantripChange: SpellChange;
  preparedChange: SpellChange;
}

/** The marks of a spell record. */
const marksOf = ({ name, level, ritual, concentration }: SpellRecord): SpellMarks => ({ name, level, ritual, concentration });

/** The marks of a spell from its record. A reference with no record gives its key and no marks. */
export function spellMarks(content: Content, reference: string): SpellMarks {
  const spell = findRecord(content, "spells", reference);
  return spell ? marksOf(spell) : { name: parseReference(reference).key, level: 0, ritual: false, concentration: false };
}

type ListKind = "cantrips" | "prepared";

const entryOf = (built: Built2024, classRef: string) => built.spellcasting.find((entry) => entry.class === classRef);
const countOf = (entry: ClassSpellcasting, kind: ListKind) => (kind === "cantrips" ? entry.cantripCount : entry.preparedCount);

/**
 * The prerequisites of a spell option. A prepared spell needs a spell level
 * for which the class has slots. A spell that is always prepared is not an
 * option. Too many spells in a list give a problem on each spell after the
 * count.
 */
function spellPrereqs(classRef: string, kind: ListKind, reference: string, level: number): Prereq<Built2024>[] {
  const prereqs: Prereq<Built2024>[] = [
    { label: "Not always prepared already", canChoose: (built) => !built.spells.some((s) => s.spell === reference), hideIfFail: true },
    {
      label: kind === "cantrips" ? "No more cantrips than the Cantrips count" : "No more spells than the Prepared Spells count",
      canChoose: (built) => {
        const entry = entryOf(built, classRef);
        return entry !== undefined && entry[kind].length < countOf(entry, kind);
      },
      stillValid: (built) => {
        const entry = entryOf(built, classRef);
        return entry !== undefined && entry[kind].findIndex((s) => s.spell === reference) < countOf(entry, kind);
      },
    },
  ];
  if (kind === "cantrips") return prereqs;
  return [
    {
      label: "A spell level for which the class has spell slots",
      canChoose: (built) => level <= (entryOf(built, classRef)?.maxSpellLevel ?? 0),
      hideIfFail: true,
    },
    ...prereqs,
  ];
}

/** A spell of the class list as an option. It adds the spell to the list of the class entry. */
function spellOption(classRef: string, kind: ListKind, reference: string, spell: SpellRecord): Option<Built2024> {
  const added: ClassSpell = { spell: reference, ...marksOf(spell) };
  return option<Built2024>({
    key: reference,
    name: spell.name,
    // After the entry of the class, which the class option pushes.
    modifiers: [
      m.update("spellcasting", (entries) => entries.map((entry) => (entry.class === classRef ? { ...entry, [kind]: [...entry[kind], added] } : entry)), {
        order: ADD_ORDER,
      }),
    ],
    prereqs: spellPrereqs(classRef, kind, reference, spell.level),
  });
}

/**
 * The selections of one list: one for each class level where the count is
 * above 0, offered only at that class level. All of them store their choices
 * at one ref under the class, so the choices stay when the class level
 * changes, and the count follows the class level.
 */
function listSelections(
  classRef: string,
  className: string,
  kind: ListKind,
  counts: readonly number[],
  options: readonly Option<Built2024>[],
): Selection<Built2024>[] {
  const key = kind === "cantrips" ? "cantrips" : "prepared-spells";
  const name = kind === "cantrips" ? `${className} Cantrips` : `${className} Prepared Spells`;
  return counts.flatMap((count, i) =>
    count > 0
      ? [
          selection<Built2024>({
            key,
            name,
            ref: ["class", classRef, key],
            min: count,
            max: count,
            multiselect: true,
            tags: ["spells"],
            options,
            prereq: (built) => (built.classLevels[classRef] ?? 0) === i + 1,
          }),
        ]
      : [],
  );
}

/** The class levels. */
const LEVELS = Array.from({ length: 20 }, (_, i) => i + 1);

/** The spell options of one list of the class. */
function listOptions(content: Content, classRef: string, kind: ListKind): Option<Built2024>[] {
  return recordsOf(content, "spells")
    .filter(({ record: spell }) => spell.classes.includes(classRef) && (kind === "cantrips" ? spell.level === 0 : spell.level > 0))
    .map(({ reference, record: spell }) => spellOption(classRef, kind, reference, spell));
}

/**
 * More cantrips of the class list, for example the Thaumaturge of the
 * Cleric (SRD 5.2.1 p37): the Cantrips count of the class gets `count`
 * more, and a selection in the pool of the class cantrips takes `count`
 * more choices. The cantrips are class cantrips, so a class level can
 * replace one of them as the other cantrips.
 */
export function extraCantripParts(content: Content, classRef: string, count: number, name: string): OptionParts<Built2024> {
  const record = findRecord(content, "classes", classRef);
  if (!record) throw new RecordError(classRef, ["effects"], `no class "${classRef}" is loaded for the extra cantrips`);
  return {
    modifiers: [
      m.update(
        "spellcasting",
        (entries) => entries.map((entry) => (entry.class === classRef ? { ...entry, cantripCount: entry.cantripCount + count } : entry)),
        {
          order: ADD_ORDER,
          name,
        },
      ),
    ],
    selections: [
      selection<Built2024>({
        key: "cantrips",
        name: `${record.name} Cantrips`,
        ref: ["class", classRef, "cantrips"],
        min: count,
        max: count,
        multiselect: true,
        tags: ["spells"],
        options: listOptions(content, classRef, "cantrips"),
      }),
    ],
  };
}

/** What the hook `spellcasting` gives to the class `classRef`: the entry of the class, and the two selections. */
export function spellcastingParts(content: Content, classRef: string, args: SpellcastingArgs): OptionParts<Built2024> {
  const record = findRecord(content, "classes", classRef);
  if (!record) throw new RecordError(classRef, ["effects"], "the hook spellcasting is for the effects of a class");
  const row = (level: number) => record.table?.find((r) => r.level === level)?.spellcasting;
  const { ability, progression, cantripChange, preparedChange } = args;

  const entry = (q: Reader<Built2024>): ClassSpellcasting => {
    const level = q("classLevels")[classRef] ?? 0;
    return {
      class: classRef,
      level,
      ability,
      progression,
      ...spellNumbers(q, ability),
      cantripCount: row(level)?.cantrips ?? 0,
      preparedCount: row(level)?.preparedSpells ?? 0,
      maxSpellLevel: highestSpellLevel(progression, level),
      cantripChange,
      preparedChange,
      cantrips: [],
      prepared: [],
    };
  };

  const options = (kind: ListKind) => listOptions(content, classRef, kind);

  return {
    modifiers: [m.push("spellcasting", entry, { deps: ["classLevels", ...SPELL_NUMBER_DEPS], name: "Spellcasting" })],
    selections: [
      ...listSelections(
        classRef,
        record.name,
        "cantrips",
        LEVELS.map((level) => row(level)?.cantrips ?? 0),
        options("cantrips"),
      ),
      ...listSelections(
        classRef,
        record.name,
        "prepared",
        LEVELS.map((level) => row(level)?.preparedSpells ?? 0),
        options("prepared"),
      ),
    ],
  };
}
