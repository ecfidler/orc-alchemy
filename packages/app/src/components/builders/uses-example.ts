// The example character of the uses preview and the one sentence under it
// (docs/design/homebrew-forms.md, "Preview"). The numbers of the example
// come from the engine folder (uses-preview.ts), so the preview and the
// sentence give the same amount.

import { scaledAmount } from "../../engine/sheet-features.ts";
import { ABILITY_NAMES } from "../../engine/sheet-text.ts";
import { exampleNumbers } from "../../engine/uses-preview.ts";
import { type ResourceAmount, resourceAmountAt } from "../../resources/amount.ts";
import { baseAbility, baseOf, plusText, scaledNumber, scaledNumberOrDefault, scaledOf } from "./uses.ts";

/** The example character's level and ability score when the preview opens. */
export const EXAMPLE_LEVEL = 5;
export const EXAMPLE_SCORE = 16;

/**
 * The one sentence under the preview for a scaled amount: "Uses equal 5 ×
 * your paladin level. A level 5 character gets 25." levelName is the class
 * of a class or subclass form, or null in other forms, where a level is the
 * character level. appAmount is the app amount of the feature (ORC-477): with
 * the proficiency bonus times n, the sentence says "2 × your proficiency
 * bonus", and the example gets the app amount.
 */
export function usesSentence(frequency: unknown, levelName: string | null, level: number, score: number, appAmount?: ResourceAmount): string {
  const base = baseOf(frequency);
  const ability = baseAbility(frequency);
  const times = scaledNumberOrDefault(frequency, "times");
  const plus = scaledNumberOrDefault(frequency, "plus");
  const min = scaledNumber(frequency, "min");
  const parts: string[] = [];
  if (ability) parts.push(`your ${ABILITY_NAMES[ability]} modifier`);
  else if (base === "prof") {
    const n = appAmount?.kind === "proficiency" ? (appAmount.times ?? 1) : 1;
    parts.push(`${n === 1 ? "" : `${n} × `}your proficiency bonus`);
  } else if (base === "level") parts.push(`${times === 1 ? "" : `${times} × `}your ${levelName ? levelName.toLowerCase() : "character"} level`);
  if (parts.length === 0) parts.push(String(plus));
  else if (plus !== 0) parts.push(plusText(plus));
  if (typeof min === "number") parts.push(`(minimum ${min})`);
  const numbers = exampleNumbers(level, score);
  const n = appAmount ? resourceAmountAt(appAmount, numbers) : scaledAmount(scaledOf(frequency), numbers);
  return `Uses equal ${parts.join(" ")}. A level ${level} character${ability ? ` with ${score} ${ABILITY_NAMES[ability]}` : ""} gets ${n}.`;
}
