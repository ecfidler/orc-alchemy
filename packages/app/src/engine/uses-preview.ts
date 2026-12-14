// The uses preview of the homebrew forms (ORC-204, docs/design/homebrew-forms.md,
// "Preview"): a pack feature as the sheet shows it for an example character.
// It builds the feature as the engine builds it, with scaledAmount for a
// scaled amount, then gives it to the sheet's own toSheetFeature and
// sectionOf. The forms import this, and never the engine's built shape. An
// app amount of a plain use (ORC-477) goes on the feature with withAppAmount,
// the function of the sheet.
import type { Amount, Feature } from "@pubdoor/dmv";
import type { AmountNumbers } from "../resources/amount.ts";
import { AMOUNT_KEY } from "../resources/pack-keys.ts";
import { readAmount } from "../resources/pack-resources.ts";
import { withAppAmount } from "../resources/sheet-resources.ts";
import { isMap, untag } from "./content.ts";
import type { SheetFeature } from "./sheet.ts";
import { type FeatureSection, scaledAmount, sectionOf, toSheetFeature } from "./sheet-features.ts";

/** A stored map in verbose Transit-JSON, such as a feature of a pack. */
type TransitMap = Record<string, unknown>;

/**
 * The numbers of the example character: every ability score is `score`,
 * and the level is both the character level and the class level. The
 * proficiency bonus is 2 at level 1, and 1 more at each 4 levels; an ability
 * modifier is (score - 10) / 2, rounded down.
 */
export function exampleNumbers(level: number, score: number): AmountNumbers {
  return { level, proficiencyBonus: 2 + Math.floor((level - 1) / 4), abilityModifier: () => Math.floor((score - 10) / 2) };
}

/**
 * The stored :frequency as the engine builds it for a character with these
 * numbers: the unit without its "~:", and the amount as a number. No unit
 * and no amount stay absent; the sheet shows no amount as 1 use, and no
 * unit with no tag. Undefined for no uses.
 */
export function builtFrequency(frequency: unknown, numbers: AmountNumbers): Partial<Amount> | undefined {
  if (!isMap(frequency)) return undefined;
  const built: Partial<Amount> = {};
  const units = frequency["~:units"];
  if (typeof units === "string") built.units = untag(units);
  const amount = frequency["~:amount"];
  if (typeof amount === "number") built.amount = amount;
  else if (isMap(amount)) built.amount = scaledAmount(amount, numbers);
  return built;
}

/** A stored feature in the preview: its sheet section, and the feature as the sheet shows it. */
export interface PreviewFeature {
  section: FeatureSection;
  feature: SheetFeature;
}

/**
 * The stored feature (a map of :name, :type, :description and :frequency)
 * as the sheet shows it for a character with these numbers, and the sheet
 * section that its type gives. The app amount of the feature, when it has
 * one, wins over the engine amount, as on the sheet.
 */
export function previewFeature(trait: TransitMap, numbers: AmountNumbers): PreviewFeature {
  const storedType = trait["~:type"];
  const type = typeof storedType === "string" && storedType !== "" ? untag(storedType) : undefined;
  const built: Feature = {
    name: String(trait["~:name"] ?? ""),
    description: String(trait["~:description"] ?? ""),
    type,
    frequency: builtFrequency(trait["~:frequency"], numbers) as Amount | undefined,
  };
  const amount = readAmount(trait[AMOUNT_KEY]);
  const feature = toSheetFeature(built);
  return { section: sectionOf(type), feature: amount ? withAppAmount(feature, amount, numbers, () => 0) : feature };
}
