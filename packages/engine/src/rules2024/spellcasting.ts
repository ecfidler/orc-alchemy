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

import type { Key, Reader } from "../core/modifiers.ts";
import { type Option, type OptionParts, option, type Prereq, type Selection, selection } from "../core/template.ts";
import { keyFromName, parseReference } from "../format/keys.ts";
import type { SpellRecord } from "../format/schema.ts";
import { type Ability, ADD_ORDER, type Built2024, m } from "./built.ts";
import { notAlready } from "./choices.ts";
import { type Content, findRecord, recordsOf } from "./content.ts";
import { compileSpellUses, type SpellUsesArg } from "./hooks/hook.ts";
import { RecordError, unique } from "./record-values.ts";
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
export const SPELL_NUMBER_DEPS = ["abilityModifiers", "proficiencyBonus", "spellAttackBonus", "spellSaveDcBonus"] as const;

/** The spell save DC and the spell attack bonus of `ability`, for a class or a trait. */
export function spellNumbers(q: Reader<Built2024>, ability: Ability): SpellNumbers {
  const modifier = q("abilityModifiers")[ability];
  const proficiency = q("proficiencyBonus");
  return { saveDc: 8 + modifier + proficiency + q("spellSaveDcBonus"), attackBonus: modifier + proficiency + q("spellAttackBonus") };
}

/** A spell in a class spellbook. `from` names an extra spellbook pool, or is omitted for base spellbook spells. */
export interface SpellbookSpell extends ClassSpell {
  /** The key of the `spellbook-spells` selection that added the spell; omitted for base spellbook spells. */
  from?: string;
}

/**
 * The spellbook of a class that prepares spells from one, such as the Wizard
 * (SRD 5.2.1 p77 to p79).
 */
export interface Spellbook {
  /** The number of spells that the class and its features add to the book by this class level. */
  count: number;
  /** The spells in the spellbook, apart from the prepared list. */
  spells: readonly SpellbookSpell[];
  /** True when Ritual Adept lets the caster cast Ritual spells in the spellbook without preparing them (SRD 5.2.1 p78). */
  ritualAdept: boolean;
  /** The Ritual spells in the spellbook that can be cast as Rituals from the book. Empty without Ritual Adept. */
  ritualSpells: readonly SpellbookSpell[];
  /** The number of prepared spells the caster can replace from the spellbook on a Short Rest (Memorize Spell, SRD 5.2.1 p79). */
  shortRestPreparedSwap: number;
}

/** The spellbook configuration of the hook `spellcasting`. */
export interface SpellbookArgs {
  /** The number of level 1 spells in the spellbook at class level 1. */
  initial: number;
  /** The number of spells added to the spellbook on each subsequent class level. */
  perLevel: number;
  /** True when Ritual Adept lets the caster cast any Ritual spell in the spellbook without preparing it. */
  ritualAdept?: boolean;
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
  /** Present for a spellbook caster, such as the Wizard (SRD 5.2.1 p77). */
  spellbook?: Spellbook;
}

/** The arguments of the hook `spellcasting`. */
export interface SpellcastingArgs {
  ability: Ability;
  progression: SpellProgression;
  cantripChange: SpellChange;
  preparedChange: SpellChange;
  spellbook?: SpellbookArgs;
}

/** The marks of a spell record. */
export const marksOf = ({ name, level, ritual, concentration }: SpellRecord): SpellMarks => ({ name, level, ritual, concentration });

/** The marks of a spell from its record. A reference with no record gives its key and no marks. */
export function spellMarks(content: Content, reference: string): SpellMarks {
  const spell = findRecord(content, "spells", reference);
  return spell ? marksOf(spell) : { name: parseReference(reference).key, level: 0, ritual: false, concentration: false };
}

type ListKind = "cantrips" | "prepared";

/** The `spellcasting` entry of `classRef`, if the character has levels in that caster class. */
export const entryOf = (built: Built2024, classRef: string) => built.spellcasting.find((entry) => entry.class === classRef);
const countOf = (entry: ClassSpellcasting, kind: ListKind) => (kind === "cantrips" ? entry.cantripCount : entry.preparedCount);

/** Whether `reference` is in the spellbook of `classRef`. */
export const inSpellbook = (built: Built2024, classRef: string, reference: string): boolean =>
  entryOf(built, classRef)?.spellbook?.spells.some((s) => s.spell === reference) ?? false;

/** Adds `added` to the spellbook of `classRef`, and to `ritualSpells` when Ritual Adept applies. */
export function addToSpellbook(entries: readonly ClassSpellcasting[], classRef: string, added: SpellbookSpell): ClassSpellcasting[] {
  return entries.map((entry) => {
    if (entry.class !== classRef || !entry.spellbook) return entry;
    const { spellbook } = entry;
    const ritualSpells = spellbook.ritualAdept && added.ritual ? [...spellbook.ritualSpells, added] : spellbook.ritualSpells;
    return { ...entry, spellbook: { ...spellbook, spells: [...spellbook.spells, added], ritualSpells } };
  });
}

/** A prerequisite that `classRef` has spell slots of at least `level` (cantrips are level 0 and always pass). */
function slotLevelPrereq(classRef: string, level: number): Prereq<Built2024> {
  return {
    label: "A spell level for which the class has spell slots",
    canChoose: (built) => level <= (entryOf(built, classRef)?.maxSpellLevel ?? 0),
    hideIfFail: true,
  };
}

/** A spell of the class list as a spellbook option. `cap` gives the pool's spell count at the class level, and `pool` names an extra pool. */
export function spellbookOption(classRef: string, reference: string, spell: SpellRecord, cap: (level: number) => number, pool?: string): Option<Built2024> {
  const added: SpellbookSpell = { spell: reference, ...marksOf(spell), ...(pool ? { from: pool } : {}) };
  const inPool = (built: Built2024) => {
    const entry = entryOf(built, classRef);
    const book = entry?.spellbook;
    if (!entry || !book) return undefined;
    return { spells: book.spells.filter((s) => s.from === pool), limit: cap(entry.level) };
  };
  return option<Built2024>({
    key: reference,
    name: spell.name,
    spellLevel: spell.level,
    ...(spell.description ? { help: spell.description } : {}),
    modifiers: [m.update("spellcasting", (entries) => addToSpellbook(entries, classRef, added), { order: ADD_ORDER })],
    prereqs: [
      slotLevelPrereq(classRef, spell.level),
      notAlready("Not in your spellbook already", (built) => entryOf(built, classRef)?.spellbook?.spells.map((s) => s.spell) ?? [], reference),
      {
        label: "No more spells than the Spellbook count",
        canChoose: (built) => {
          const p = inPool(built);
          return p !== undefined && p.spells.length < p.limit;
        },
        stillValid: (built) => {
          const p = inPool(built);
          if (!p) return false;
          const index = p.spells.findIndex((s) => s.spell === reference);
          return index >= 0 && index < p.limit;
        },
      },
    ],
  });
}

/**
 * The prerequisites of a spell option. A prepared spell needs a spell level
 * for which the class has slots, and for a spellbook caster it must be in
 * the spellbook. A spell that is always prepared is not an option. Too many
 * spells in a list give a problem on each spell after the count.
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
    slotLevelPrereq(classRef, level),
    {
      label: "In your spellbook",
      canChoose: (built) => !entryOf(built, classRef)?.spellbook || inSpellbook(built, classRef, reference),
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
    spellLevel: spell.level,
    ...(spell.description ? { help: spell.description } : {}),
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
export function leveledSpellSelections(
  classRef: string,
  key: string,
  name: string,
  counts: readonly number[],
  options: readonly Option<Built2024>[],
): Selection<Built2024>[] {
  return counts.flatMap((count, i) =>
    count > 0
      ? [
          selection<Built2024>({
            key,
            name,
            kind: "spell",
            ref: ["class", classRef, key],
            min: count,
            max: count,
            multiselect: true,
            tags: ["spell", "spells"],
            options,
            prereq: (built) => (built.classLevels[classRef] ?? 0) === i + 1,
          }),
        ]
      : [],
  );
}

/** The class levels. */
export const CLASS_LEVELS = Array.from({ length: 20 }, (_, i) => i + 1);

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
        kind: "spell",
        ref: ["class", classRef, "cantrips"],
        min: count,
        max: count,
        multiselect: true,
        tags: ["spell", "spells"],
        options: listOptions(content, classRef, "cantrips"),
      }),
    ],
  };
}

/**
 * Adds the leveled spells of other class lists to a class's prepared spells
 * pool, for example Bard Magical Secrets at level 10 (SRD 5.2.1 p33). The
 * selection joins the class's `prepared-spells` pool with count 0, so the
 * class's Prepared Spells count and slot level cap still apply.
 */
export function extraSpellListParts(content: Content, recordRef: string, classRef: string, lists: readonly string[]): OptionParts<Built2024> {
  const record = findRecord(content, "classes", classRef);
  if (!record) throw new RecordError(recordRef, ["effects"], `no class "${classRef}" is loaded for extra spell lists`);
  const options = recordsOf(content, "spells")
    .filter(({ record: spell }) => spell.level > 0 && !spell.classes.includes(classRef) && spell.classes.some((c) => lists.includes(c)))
    .map(({ reference, record: spell }) => spellOption(classRef, "prepared", reference, spell));
  return {
    modifiers: [],
    selections: [
      selection<Built2024>({
        key: "prepared-spells",
        name: `${record.name} Prepared Spells`,
        kind: "spell",
        ref: ["class", classRef, "prepared-spells"],
        min: 0,
        max: 0,
        multiselect: true,
        tags: ["spell", "spells"],
        options,
        prereq: (built) => (entryOf(built, classRef)?.preparedCount ?? 0) > 0,
      }),
    ],
  };
}

export interface AlwaysPreparedChoiceArgs {
  name: string;
  lists?: readonly string[];
  count: number;
  includeCantrips: boolean;
  exactLevel?: number;
  ritualOnly?: boolean;
  uses?: SpellUsesArg;
}

/** All spells the character already knows or has prepared across granted spells and class spellcasting. */
function knownSpells(built: Built2024): string[] {
  return [
    ...built.spells.map((s) => s.spell),
    ...built.spellcasting.flatMap((entry) => [...entry.cantrips.map((s) => s.spell), ...entry.prepared.map((s) => s.spell)]),
  ];
}

/**
 * A choice of spells from one or more class lists (or all loaded spells when
 * `lists` is omitted) that are always prepared with a class's spellcasting
 * ability. Without `exactLevel`, options are capped by that class's own
 * highest spell slot level (for example College of Lore Magical Discoveries,
 * SRD 5.2.1 p35). With `exactLevel`, only spells of that level are offered
 * regardless of slot level (for example Mystic Arcanum and Pact of the Tome,
 * SRD 5.2.1 p72, p74).
 */
export function alwaysPreparedChoiceParts(
  content: Content,
  recordRef: string,
  classRef: string,
  { name, lists, count, includeCantrips, exactLevel, ritualOnly, uses }: AlwaysPreparedChoiceArgs,
): OptionParts<Built2024> {
  const record = findRecord(content, "classes", classRef);
  if (!record) throw new RecordError(recordRef, ["effects"], `no class "${classRef}" is loaded for always-prepared spell choice`);
  const fallbackAbility: Ability = Array.isArray(record.primaryAbility) ? record.primaryAbility[0] : "cha";
  const minLevel = includeCantrips ? 0 : 1;
  const matchesFilter = (spell: SpellRecord) =>
    (exactLevel === undefined ? spell.level >= minLevel : spell.level === exactLevel) &&
    (!ritualOnly || spell.ritual) &&
    (lists === undefined || spell.classes.some((c) => lists.includes(c)));

  const compiledUses = uses ? compileSpellUses(uses, { content, record: recordRef }) : undefined;
  const spellDeps = unique<Key<Built2024>>(["spellcasting", ...SPELL_NUMBER_DEPS, ...(compiledUses?.deps ?? [])]);

  const options = recordsOf(content, "spells")
    .filter(({ record: spell }) => matchesFilter(spell))
    .map(({ reference, record: spell }) => {
      const marks = marksOf(spell);
      const prereqs: Prereq<Built2024>[] = [
        ...(exactLevel === undefined ? [slotLevelPrereq(classRef, spell.level)] : []),
        {
          ...notAlready("Not always prepared already", knownSpells, reference),
          hideIfFail: true,
        },
      ];
      return option<Built2024>({
        key: reference,
        name: spell.name,
        spellLevel: spell.level,
        ...(spell.description ? { help: spell.description } : {}),
        modifiers: [
          m.push(
            "spells",
            (q) => {
              const ability = q("spellcasting").find((entry) => entry.class === classRef)?.ability ?? fallbackAbility;
              return {
                spell: reference,
                ...marks,
                source: recordRef,
                ability,
                ...spellNumbers(q, ability),
                ...(compiledUses ? { uses: compiledUses.resolve(q) } : {}),
              };
            },
            { deps: spellDeps, name },
          ),
        ],
        prereqs,
      });
    });

  return {
    modifiers: [],
    selections: [
      selection<Built2024>({ key: keyFromName(name), name, kind: "spell", min: count, max: count, multiselect: count > 1, tags: ["spell", "spells"], options }),
    ],
  };
}

/** What the hook `spellcasting` gives to the class `classRef`: the entry of the class, and its spell selections. */
export function spellcastingParts(content: Content, classRef: string, args: SpellcastingArgs): OptionParts<Built2024> {
  const record = findRecord(content, "classes", classRef);
  if (!record) throw new RecordError(classRef, ["effects"], "the hook spellcasting is for the effects of a class");
  const row = (level: number) => record.table?.find((r) => r.level === level)?.spellcasting;
  const { ability, progression, cantripChange, preparedChange, spellbook } = args;
  const bookCountAt = (level: number) => (spellbook && level >= 1 ? spellbook.initial + spellbook.perLevel * (level - 1) : 0);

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
      ...(spellbook
        ? {
            spellbook: {
              count: bookCountAt(level),
              spells: [],
              ritualAdept: Boolean(spellbook.ritualAdept),
              ritualSpells: [],
              shortRestPreparedSwap: 0,
            },
          }
        : {}),
    };
  };

  const spellbookSelections = spellbook
    ? leveledSpellSelections(
        classRef,
        "spellbook",
        `${record.name} Spellbook`,
        CLASS_LEVELS.map(bookCountAt),
        recordsOf(content, "spells")
          .filter(({ record: spell }) => spell.classes.includes(classRef) && spell.level > 0)
          .map(({ reference, record: spell }) => spellbookOption(classRef, reference, spell, bookCountAt)),
      )
    : [];

  return {
    modifiers: [m.push("spellcasting", entry, { deps: ["classLevels", ...SPELL_NUMBER_DEPS], name: "Spellcasting" })],
    selections: [
      ...leveledSpellSelections(
        classRef,
        "cantrips",
        `${record.name} Cantrips`,
        CLASS_LEVELS.map((level) => row(level)?.cantrips ?? 0),
        listOptions(content, classRef, "cantrips"),
      ),
      ...spellbookSelections,
      ...leveledSpellSelections(
        classRef,
        "prepared-spells",
        `${record.name} Prepared Spells`,
        CLASS_LEVELS.map((level) => row(level)?.preparedSpells ?? 0),
        listOptions(content, classRef, "prepared"),
      ),
    ],
  };
}
