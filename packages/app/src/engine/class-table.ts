// The parts of the Compendium entry of a pack class that its record does not hold as text (docs/design/compendium.md "The
// level table"): the proficiencies and the level table. The record of an SRD class has both as text (`proficiencies`,
// `table`), and the record of a pack class has the numbers. The facts and the names of the features are those of the modal
// of the class (class-detail.ts).

import { tag } from "@orc-alchemy/engine/2014/stored";
import { optionsOf } from "./character-2014.ts";
import { CLASS_TYPE, type ClassFeatureRow, classFacts, classFeatures } from "./class-detail.ts";
import {
  type ClassRecord2014,
  type ClassTable2014,
  type ClassTableColumn2014,
  type EvaluateOptions2014,
  engine2014,
  type Homebrew,
  type StoredMap,
} from "./engine-2014.ts";
import type { DetailFact } from "./origin-detail.ts";
import { ordinal } from "./sheet-text.ts";

const LEVELS = Array.from({ length: 20 }, (_, i) => i + 1);
/** The text of a cell with no value. */
const NONE = "—";
/** The group heading of the spell slot columns. */
const SLOTS_GROUP = "Spell slots per spell level";

/** What the Compendium entry of a pack class shows besides the texts of the pack. */
export interface ClassParts {
  /** Saving throws, Armor and weapons, and Skills, each only when the class gives it. */
  proficiencies: DetailFact[];
  /** A row for each level from 1 to 20. */
  table: ClassTable2014;
}

interface Column {
  column: ClassTableColumn2014;
  cell: (level: number) => string;
}

/** A column of numbers; undefined when no level has a number. */
function countColumn(column: ClassTableColumn2014, value: (level: number) => number | undefined): Column[] {
  return LEVELS.some(value) ? [{ column, cell: (level) => String(value(level) || NONE) }] : [];
}

/** The number at the level of a table that has only the levels where the number changes. */
const latest = (table: Record<string, number> | undefined, level: number) =>
  Object.entries(table ?? {})
    .sort(([a], [b]) => Number(b) - Number(a))
    .find(([from]) => Number(from) <= level)?.[1];

/** The cantrips known, the spells known, and the slots of each spell level under one heading. */
function spellColumns({ spellcasting }: ClassRecord2014): { known: Column[]; slots: Column[] } {
  if (spellcasting === undefined) return { known: [], slots: [] };
  const { cantripsKnownByLevel, spellsKnownByLevel, progression } = spellcasting;
  const slots = LEVELS.map((level) => engine2014().classSpellSlots(progression, level));
  return {
    known: [
      ...countColumn("Cantrips known", (level) => latest(cantripsKnownByLevel, level)),
      ...countColumn("Spells known", (level) => latest(spellsKnownByLevel, level)),
    ],
    slots: slots[0].flatMap((_, i) => countColumn({ heading: ordinal(i + 1), group: SLOTS_GROUP }, (level) => slots[level - 1][i])),
  };
}

/** A column for each selection that the class gives at some levels, with how many picks the character has up to the level. */
function choiceColumns({ choices = [] }: ClassRecord2014): Column[] {
  const ofLevels = choices.filter(({ inLevel }) => inLevel);
  return [...new Set(ofLevels.map(({ selectionKey }) => selectionKey))].flatMap((key) => {
    const same = ofLevels.filter(({ selectionKey }) => selectionKey === key);
    return countColumn(same[0].name, (level) => same.reduce((sum, choice) => (choice.level <= level ? sum + choice.max : sum), 0));
  });
}

/**
 * A column for each feature whose uses change between the levels. Uses that come from an ability score are the same at
 * each level here, so they have no column.
 */
function usesColumns({ features = [] }: ClassRecord2014, proficiencyBonus: (level: number) => number): Column[] {
  const abilityModifiers = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  return features.flatMap(({ name, level: first, uses }) => {
    if (uses === undefined) return [];
    const amounts = new Map(
      LEVELS.filter((level) => level >= first).map((level) => [
        level,
        engine2014().evaluateScaledAmount(uses.amount, { level, proficiencyBonus: proficiencyBonus(level), abilityModifiers }),
      ]),
    );
    if (new Set(amounts.values()).size < 2) return [];
    return [{ column: name, cell: (level) => String(amounts.get(level) || NONE) }];
  });
}

const featuresAt = (rows: readonly ClassFeatureRow[], level: number) => rows.find((row) => row.level === level)?.names.join(", ") ?? NONE;

/** The proficiencies, from the facts of the modal of the class. The entry shows its hit die and its subclasses in other places. */
function proficienciesOf(key: string, options: EvaluateOptions2014): DetailFact[] {
  return (classFacts(key, options)?.facts ?? []).flatMap(({ label, value }) => {
    if (label === "Armor, weapons") return value === "No armor" ? [] : [{ label: "Armor and weapons", value }];
    return label === "Saving throws" || label === "Skills" ? [{ label, value }] : [];
  });
}

/** The key that the class of an entry has while the engine reads it. No SRD class has it, and the options have no other pack class. */
const ENTRY_CLASS = "entry-class";
const CLASSES = tag(CLASS_TYPE);

/** The proficiencies and the level table of the only pack class of the options, whose key is ENTRY_CLASS. */
function classParts(options: EvaluateOptions2014): ClassParts {
  const key = ENTRY_CLASS;
  // The engine makes a record of each class that is a map (convert.test.ts), with a default for a value that it cannot read.
  const record = engine2014().getRecord("classes", key, options)!;
  const proficiencyBonus = engine2014().proficiencyBonusAt;
  const features = classFeatures(key, options);
  const { known, slots } = spellColumns(record);
  const columns: Column[] = [
    { column: "Level", cell: ordinal },
    { column: "Proficiency bonus", cell: (level) => `+${proficiencyBonus(level)}` },
    { column: "Features", cell: (level) => featuresAt(features, level) },
    ...known,
    ...choiceColumns(record),
    ...usesColumns(record, proficiencyBonus),
    ...slots,
  ];
  return {
    proficiencies: proficienciesOf(key, options),
    table: { columns: columns.map(({ column }) => column), rows: LEVELS.map((level) => columns.map(({ cell }) => cell(level))) },
  };
}

/**
 * The parts of a class of a pack, from its stored record. `homebrew` has the packs that are on: the class can use their
 * selections. The engine reads the class alone and under a key of its own. So the parts are never those of another
 * class, and the order of the packs and a key that the engine refuses do not matter.
 */
export function packClassParts(homebrew: Homebrew | undefined, pack: string, record: StoredMap): ClassParts {
  const packs = Object.entries({ ...homebrew, [pack]: homebrew?.[pack] ?? {} }).map(([name, plugin]) => {
    const { [CLASSES]: _classes, ...others } = plugin;
    return [name, name === pack ? { ...others, [CLASSES]: { [tag(ENTRY_CLASS)]: record } } : others] as const;
  });
  return classParts(optionsOf({ homebrew: Object.fromEntries(packs) }));
}
