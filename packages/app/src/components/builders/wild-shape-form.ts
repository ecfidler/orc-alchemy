// What the subclass form, the Review interactivity page and the import log show and write for the suggested Wild Shape
// limits (ORC-658; docs/design/homebrew-forms.md, "In the form" and "Review uses page"): the words of a suggestion, its
// quote, and the item with its rows. The rules are in suggested-wild-shape.ts.
import type { StoredMap } from "../../engine/engine-2014.ts";
import { challengeLabel } from "../../engine/stat-block.ts";
import { type CircleLimits, readCircleLimits, withCircleLimits } from "../../forms/circle-limits.ts";
import { countOfUses } from "./resource-suggestion-form.ts";
import type { WildShapeSuggestion } from "./suggested-wild-shape.ts";

const NO_LIMITS: CircleLimits = { limits: [], otherForms: [], features: [] };

/** The Wild Shape limits of an item, and empty lists for an item that stores none. */
export const circleLimits = (item: StoredMap): CircleLimits => readCircleLimits(item) ?? NO_LIMITS;

/** The rows of a suggestion in words: "CR 1 from level 2, CR 2 from level 6; Air Elemental from level 10, 2 uses". */
export function wildShapeText({ limits, otherForms }: Pick<WildShapeSuggestion, "limits" | "otherForms">): string {
  const ratings = limits.map(({ from, value }) => `CR ${challengeLabel(value)} from level ${from}`).join(", ");
  const forms = otherForms.map(({ name, from, uses }) => `${name} from level ${from}, ${countOfUses(uses)}`);
  return [ratings, ...forms].filter(Boolean).join("; ");
}

/** The sentences of a suggestion in one quote, with "…" for the text between two of them. */
export function wildShapeQuote({ matches }: WildShapeSuggestion): string {
  let quote = "";
  let end = 0;
  for (const { sentence, quote: text } of [...matches].sort((a, b) => a.sentence.start - b.sentence.start)) {
    // The sentence of a limit can name a form too.
    if (sentence.start < end) continue;
    quote += `${quote === "" ? "" : sentence.start - end <= 2 ? " " : " … "}${text}`;
    end = sentence.end;
  }
  return quote;
}

/** The item with the rows of the suggestions in its Wild Shape limits. A limit replaces the one of its level, and a creature that is there stays as it is. */
export function withWildShape(item: StoredMap, suggestions: readonly Pick<WildShapeSuggestion, "limits" | "otherForms">[]): StoredMap {
  let { limits, otherForms, features } = circleLimits(item);
  for (const s of suggestions) {
    const levels = new Set(s.limits.map(({ from }) => from));
    limits = [...limits.filter(({ from }) => !levels.has(from)), ...s.limits].sort((a, b) => a.from - b.from);
    otherForms = [...otherForms, ...s.otherForms.filter(({ key }) => !otherForms.some((row) => row.key === key))];
  }
  return withCircleLimits(item, { limits, otherForms, features });
}

/** True when the item has each row of the suggestion already. */
export function hasWildShape(item: StoredMap, s: WildShapeSuggestion): boolean {
  const { limits, otherForms } = circleLimits(item);
  return (
    s.limits.every((step) => limits.some(({ from, value }) => from === step.from && value === step.value)) &&
    s.otherForms.every(({ key }) => otherForms.some((row) => row.key === key))
  );
}
