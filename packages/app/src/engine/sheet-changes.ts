// What a level changes on the sheet (ORC-597, docs/design/level-up.md "The Summary"): the sheet before and the sheet
// after, compared in the five groups of the Summary. It gives data; the page writes the sentences. It evaluates nothing. The
// sheets do not have the replacements of the level, so the caller gives them.
import type { Sheet, SheetFeature } from "./sheet.ts";
import { type NumberLine, numberChanges, pairs } from "./sheet-changes-numbers.ts";
import { type Replaced, type SpellLine, spellChanges } from "./sheet-changes-spells.ts";
import { allFeatures } from "./sheet-features.ts";
import { ABILITY_NAMES } from "./sheet-text.ts";
import type { SpellLookup } from "./spell-records.ts";

/** A fact of a feature with its value before and after the level. `old` is null for a fact that the level gives. */
export interface FactChange {
  label: string;
  old: string | null;
  new: string;
}

/** A feature that the character had and whose facts change. */
export interface ScaledFeature {
  /** The feature after the level. */
  feature: SheetFeature;
  /** The facts that change. */
  facts: FactChange[];
}

/** The new names of a kind of proficiency, or of the resistances and immunities. */
export interface ProficiencyLine {
  label: string;
  names: string[];
}

/** The groups of the Summary, in its order. A change is in one group only. An empty group does not show. */
export interface SheetChanges {
  newFeatures: SheetFeature[];
  scaledFeatures: ScaledFeature[];
  spells: SpellLine[];
  numbers: NumberLine[];
  proficiencies: ProficiencyLine[];
}

/**
 * The changes from one sheet to the other. `lookup` gives the names of the spells of a 2014 character. It is null for
 * a 2024 sheet, whose spells have their names. A pick that replaced another is in the line of the replacement only.
 */
export function sheetChanges(before: Sheet, after: Sheet, lookup: SpellLookup | null, replaced: readonly Replaced[] = []): SheetChanges {
  const features = featurePairs(before, after);
  const numbers = numberChanges(before, after);
  return {
    newFeatures: newFeatures(before, after, features).filter((feature) => !replaced.some((r) => isReplacement(feature, r))),
    scaledFeatures: scaledFeatures(after, features, numbers),
    spells: spellChanges(before, after, lookup, replaced),
    numbers,
    proficiencies: proficiencyChanges(before, after),
  };
}

type FeaturePair = [old: SheetFeature | undefined, now: SheetFeature];

const featurePairs = (before: Sheet, after: Sheet): FeaturePair[] => pairs(allFeatures(before.features), allFeatures(after.features), (f) => f.id);

/** The features that are only the choice itself (spec, "New features"): what the player picked shows in their place. */
const CHOICES =
  /^(ability score improvement|expertise|(additional )?magical secrets|bonus proficiencies|mystic arcanum( \(level \d\))?|bonus cantrip|additional fighting style)$/i;

export const isChoiceName = (name: string) => CHOICES.test(name);

const isChoice = ({ name }: SheetFeature, sheet: Sheet) => isChoiceName(name) || sheet.classes.some((c) => name === `${c.name} Subclass`);

/** True for the feature of the new invocation of a replacement. The engine names it "Eldritch Invocation: Eldritch Sight". */
const isReplacement = ({ name, source }: SheetFeature, { kind, now }: Replaced) =>
  kind === "invocation" && source.kind === "class" && (name === now.name || name.endsWith(`: ${now.name}`));

/** The new features. A new special attack has a feature with its name, as Martial Arts; one with no such feature is new too. */
function newFeatures(before: Sheet, after: Sheet, features: readonly FeaturePair[]): SheetFeature[] {
  const attacks = pairs(before.specialAttacks, after.specialAttacks, (a) => a.id).filter(([, now]) => !features.some(([, f]) => f.name === now.name));
  return [...features, ...attacks].flatMap(([old, now]) => (old || isChoice(now, after) ? [] : [now]));
}

/** The facts whose change is always a line of Numbers: the attacks, the speed, the hit point maximum and the damage of the Unarmed Strike. */
export const FACTS_IN_NUMBERS: ReadonlySet<string> = new Set(["Attacks", "Speed bonus", "Extra hit points", "Damage"]);

/** The label of a save DC. Its change can be in Numbers too. */
export const SAVE_DC = "Save DC";

/** True for a save DC that has the same change in Numbers, as the spell save DC of a cleric or the ki save DC of a monk. */
const isSaveDcIn = (numbers: readonly NumberLine[], { label, old, new: now }: FactChange) =>
  label === SAVE_DC && numbers.some((line) => /save dc$/i.test(line.label) && line.changes.some((change) => change.old === old && change.new === now));

/**
 * The features whose facts change. A feature that a resource replaces, and a feature that is also a special attack, are
 * in Numbers. A count that changes is there too.
 */
function scaledFeatures(after: Sheet, features: readonly FeaturePair[], numbers: readonly NumberLine[]): ScaledFeature[] {
  const inNumbers = new Set(after.resources?.replaced);
  const attacks = new Set(after.specialAttacks.map((a) => a.name));
  return features.flatMap(([old, feature]) => {
    if (!old || inNumbers.has(feature.id) || attacks.has(feature.name)) return [];
    const facts = (feature.facts ?? []).flatMap(({ label, value }): FactChange[] => {
      const change = { label, old: old.facts?.find((fact) => fact.label === label)?.value ?? null, new: value };
      return change.old === value || FACTS_IN_NUMBERS.has(label) || isSaveDcIn(numbers, change) ? [] : [change];
    });
    return facts.length > 0 ? [{ feature, facts }] : [];
  });
}

/** The new names of each kind of proficiency, then of the resistances and immunities. */
function proficiencyChanges(before: Sheet, after: Sheet): ProficiencyLine[] {
  const kinds: [label: string, names: (sheet: Sheet) => string[]][] = [
    ["Skills", (sheet) => sheet.skills.filter((s) => s.proficient).map((s) => s.name)],
    ["Expertise", (sheet) => [...sheet.skills, ...sheet.tools].filter((s) => s.expertise).map((s) => s.name)],
    ["Saving throws", (sheet) => sheet.abilities.filter((a) => a.saveProficient).map((a) => ABILITY_NAMES[a.ability])],
    ["Tools", (sheet) => sheet.tools.map((t) => t.name)],
    ["Languages", (sheet) => sheet.languages],
    ["Weapons", (sheet) => sheet.weaponProficiencies],
    ["Armor", (sheet) => sheet.armorProficiencies],
    ["Resistances", (sheet) => sheet.resistances],
    ["Immunities", (sheet) => sheet.immunities],
    ["Condition immunities", (sheet) => sheet.conditionImmunities],
  ];
  return kinds.flatMap(([label, namesOf]) => {
    const had = new Set(namesOf(before));
    const names = [...new Set(namesOf(after))].filter((name) => !had.has(name));
    return names.length > 0 ? [{ label, names }] : [];
  });
}
