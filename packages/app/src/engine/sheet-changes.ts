// What a level changes on the sheet (ORC-597, docs/design/level-up.md "The Summary"): the sheet before and the sheet
// after, compared in the five groups of the Summary. It gives data; the page writes the sentences. It evaluates nothing. The
// sheets do not have the replacements of the level, so the caller gives them.
import type { Sheet, SheetFeature } from "./sheet.ts";
import { type NumberLine, numberChanges, pairs } from "./sheet-changes-numbers.ts";
import { type Replaced, type SpellLine, spellChanges } from "./sheet-changes-spells.ts";
import { allFeatures } from "./sheet-features.ts";
import { ABILITY_NAMES } from "./sheet-text.ts";
import type { SpellLookup } from "./spell-records.ts";
import { type TextPiece, textChanges } from "./text-changes.ts";

/** A feature that the character had and whose text changes. */
export interface ScaledFeature {
  /** The feature after the level. */
  feature: SheetFeature;
  /** Its new text, with the old words. */
  pieces: TextPiece[];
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
 * The changes from one sheet to the other. `lookup` gives the names of the spells and the damage of the attack cantrips
 * of a 2014 character. It is null for a 2024 sheet, whose spells have their names and have no rows in Attacks. A pick
 * that replaced another is in the line of the replacement only.
 */
export function sheetChanges(before: Sheet, after: Sheet, lookup: SpellLookup | null, replaced: readonly Replaced[] = []): SheetChanges {
  const features = featurePairs(before, after);
  return {
    newFeatures: newFeatures(before, after, features).filter((feature) => !replaced.some((r) => isReplacement(feature, r))),
    scaledFeatures: scaledFeatures(after, features),
    spells: spellChanges(before, after, lookup, replaced),
    numbers: numberChanges(before, after, lookup),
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

/**
 * The features whose text changes. A feature that a resource replaces, and a feature that is also a special attack, are
 * in Numbers. A count that changes is there too, so a text whose only change is its count is not here, and a text with
 * more changes marks only the others.
 */
function scaledFeatures(after: Sheet, features: readonly FeaturePair[]): ScaledFeature[] {
  const inNumbers = new Set(after.resources?.replaced);
  const attacks = new Set(after.specialAttacks.map((a) => a.name));
  return features.flatMap(([old, feature]) => {
    if (!old || old.text === feature.text || inNumbers.has(feature.id) || attacks.has(feature.name)) return [];
    const counts = old.uses && feature.uses ? ([String(old.uses.amount), String(feature.uses.amount)] as const) : undefined;
    const pieces = textChanges(old.text, feature.text, counts);
    return pieces.some((piece) => piece.kind === "change") ? [{ feature, pieces }] : [];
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
