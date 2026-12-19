// The classes with a Spellcasting feature and no spells (ORC-504, docs/design/character-builder.md "The Spells and
// Equipment steps"): a pack class can have a trait with the name "Spellcasting" that is text only, with no spell data
// in the class record. The engine then gives it no spell selection, and the Spells step says why.
import type { BuilderSelection } from "./builder.ts";
import type { Sheet } from "./sheet.ts";

/** The names of the features that say that a class casts spells. */
const SPELL_FEATURES = new Set(["Spellcasting", "Pact Magic"]);

/** A class of the character with a spell feature and no spells: its key, its name and the name of the feature. */
export interface ClassWithoutSpells {
  key: string;
  name: string;
  feature: string;
}

/**
 * Each class of the character, in the order of the sheet, that has a feature with the name "Spellcasting" or "Pact
 * Magic" at or below its level in the class, and that has no spell data: no caster entry on the sheet and no spell
 * selection of the class in `spellSelections`, the selections of the Spells step.
 */
export function classesWithoutSpells(
  sheet: Pick<Sheet, "classes" | "features" | "spellcasting">,
  spellSelections: readonly Pick<BuilderSelection, "actualPath">[],
): ClassWithoutSpells[] {
  const features = Object.values(sheet.features).flat();
  return sheet.classes.flatMap((klass) => {
    const feature = features.find(
      (f) => f.source.kind === "class" && f.source.key === klass.key && SPELL_FEATURES.has(f.name) && (f.level ?? 0) <= klass.level,
    );
    if (!feature) return [];
    if (sheet.spellcasting?.casters.some((caster) => caster.name === klass.name)) return [];
    if (spellSelections.some(({ actualPath }) => actualPath[0] === "class" && actualPath[1] === klass.key)) return [];
    return [{ key: klass.key, name: klass.name, feature: feature.name }];
  });
}

/**
 * The line of the Spells step for a class with a spell feature and no spells, with the name of the class without its
 * pack: "Artificer (Alternate) has a Spellcasting feature, but its pack gives the class no spells. To add them, turn on
 * Spellcasting for the class in My Content." The one place of this text.
 */
export function noSpellsText(className: string, feature: string): string {
  return `${className} has a ${feature} feature, but its pack gives the class no spells. To add them, turn on Spellcasting for the class in My Content.`;
}
