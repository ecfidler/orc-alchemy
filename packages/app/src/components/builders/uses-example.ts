// The example character of the previews of the homebrew forms, a feature as the sheet shows it for that character
// (ORC-204, docs/design/homebrew-forms.md, "Preview"), and the one sentence under the preview. The 2014 engine reads the
// stored feature and evaluates its uses, and the sheet makes the entry of it, thus the preview is what the sheet shows.

import { tag } from "@orc-alchemy/engine/2014/stored";
import type { AmountNumbers2014 } from "../../engine/engine-2014.ts";
import { engine2014, type StoredMap } from "../../engine/engine-2014.ts";
import type { SheetFeature } from "../../engine/sheet.ts";
import type { FeatureSection } from "../../engine/sheet-features.ts";
import { sectionOf, toSheetFeature } from "../../engine/sheet-features-2014.ts";
import { ABILITIES, ABILITY_NAMES, UNNAMED_FEATURE } from "../../engine/sheet-text.ts";
import type { ItemRecord } from "./fields.tsx";
import { baseAbility, baseOf, plusText, scaledNumber, scaledNumberOrDefault } from "./uses.ts";
import { appAmountOf } from "./uses-amount.ts";

/** The example character's level and ability score when the preview opens. */
export const EXAMPLE_LEVEL = 5;
export const EXAMPLE_SCORE = 16;

/** The numbers of the example character: every ability score is `score`, and the level is both the character level and the class level. */
export function exampleNumbers(level: number, score: number): AmountNumbers2014 {
  const { abilityModifier, proficiencyBonusAt } = engine2014();
  const modifiers = ABILITIES.map((ability) => [ability, abilityModifier(score)]);
  return { level, proficiencyBonus: proficiencyBonusAt(level), abilityModifiers: Object.fromEntries(modifiers) };
}

/** The features as an item that the engine reads. A feature that has no name yet has the name that the sheet gives it. */
export const itemOf = (features: readonly ItemRecord[]) =>
  ({
    [tag("traits")]: features.map((feature) => (String(feature[tag("name")] ?? "").trim() === "" ? { ...feature, [tag("name")]: UNNAMED_FEATURE } : feature)),
  }) as StoredMap;

/** A stored feature in the preview: its sheet section, and the feature as the sheet shows it. */
export interface PreviewFeature {
  section: FeatureSection;
  feature: SheetFeature;
}

/** The stored feature (a map of :name, :type, :description and :frequency) as the sheet shows it for a character with these numbers. */
export function previewFeature(stored: ItemRecord, numbers: AmountNumbers2014): PreviewFeature {
  const [feature] = engine2014().evaluateStoredFeatures(itemOf([stored]), { numbers }).features;
  return { section: sectionOf(feature!), feature: toSheetFeature(feature!, { inventory: [] }, { level: null, uses: feature!.uses }) };
}

/**
 * The one sentence under the preview for a scaled amount: "Uses equal 5 ×
 * your paladin level. A level 5 character gets 25." levelName is the class
 * of a class or subclass form, or null in other forms, where a level is the
 * character level. With an app amount of the proficiency bonus times n
 * (ORC-477), the sentence says "2 × your proficiency bonus".
 */
export function usesSentence(feature: ItemRecord, levelName: string | null, level: number, score: number): string {
  const frequency = feature[tag("frequency")];
  const base = baseOf(frequency);
  const ability = baseAbility(frequency);
  const times = scaledNumberOrDefault(frequency, "times");
  const plus = scaledNumberOrDefault(frequency, "plus");
  const min = scaledNumber(frequency, "min");
  const parts: string[] = [];
  if (ability) parts.push(`your ${ABILITY_NAMES[ability]} modifier`);
  else if (base === "prof") {
    const appAmount = appAmountOf(feature);
    const n = appAmount?.kind === "proficiency" ? (appAmount.times ?? 1) : 1;
    parts.push(`${n === 1 ? "" : `${n} × `}your proficiency bonus`);
  } else if (base === "level") parts.push(`${times === 1 ? "" : `${times} × `}your ${levelName ? levelName.toLowerCase() : "character"} level`);
  if (parts.length === 0) parts.push(String(plus));
  else if (plus !== 0) parts.push(plusText(plus));
  if (typeof min === "number") parts.push(`(minimum ${min})`);
  const amount = engine2014().readStoredFeatures(itemOf([feature])).features?.[0]?.uses?.amount;
  const n = amount === undefined ? 0 : engine2014().evaluateScaledAmount(amount, exampleNumbers(level, score));
  return `Uses equal ${parts.join(" ")}. A level ${level} character${ability ? ` with ${score} ${ABILITY_NAMES[ability]}` : ""} gets ${n}.`;
}
