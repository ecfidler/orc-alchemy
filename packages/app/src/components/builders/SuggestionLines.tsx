// The lines of suggested uses and a suggested type under the uses control
// (ORC-206, docs/design/homebrew-forms.md, "Suggested uses", "In the form").
// A line only shows what the text says. Nothing is stored until the user
// presses "Use this". A line shows while the feature has no uses, or while
// its type is Other.

import { NoteLine } from "@orc-alchemy/ui";
import type { StoredMap } from "../../engine/engine-2014.ts";
import type { Options } from "./fields.tsx";
import { suggestedUsesText } from "./resource-suggestion-form.ts";
import { suggestedUsesValue } from "./suggested-resources.ts";
import { readFeatureText, suggestedTypeOption } from "./suggested-uses.ts";
import type { TextMatch } from "./suggestion-text.ts";
import { usesKind } from "./uses.ts";
import type { FeatureUsesValue } from "./uses-amount.ts";

/**
 * One yellow line: what the text says, then the suggestion. lead starts
 * the line, "The text says" by default, such as "The text of “Focus”
 * says". With onUse it ends with a "Use this" button, named by
 * buttonName. A quote that ends a sentence gets no second period.
 */
export function SuggestionLine({
  quote,
  text,
  lead = "The text says",
  onUse,
  buttonName,
}: {
  quote: string;
  text: string;
  lead?: string;
  onUse?: () => void;
  buttonName?: string;
}) {
  const close = /[.!?]$/.test(quote) ? "”" : "”.";
  return (
    <NoteLine action={onUse && { label: "Use this", name: buttonName, onClick: onUse }}>
      {lead} {"“"}
      {quote}
      {close} {text}
    </NoteLine>
  );
}

const Line = ({ match, ...rest }: { match: TextMatch; text: string; onUse?: () => void; buttonName?: string }) => (
  <SuggestionLine quote={match.quote} {...rest} />
);

/**
 * The suggestion lines of a feature, from its :description. name names the
 * feature, such as "Feature 2". types is the list of the type select: a
 * suggested type that is not in it shows no line. onUses and onType get
 * the value to store: for a count by level, the uses have the table
 * (suggestedUsesValue).
 */
export function SuggestionLines({
  name,
  feature,
  types,
  resources = false,
  onUses,
  onType,
}: {
  name: string;
  feature: StoredMap;
  types: Options;
  /** True in the class form and the subclass form, whose features can store a resource: a pool text there gives no line. */
  resources?: boolean;
  onUses: (uses: FeatureUsesValue) => void;
  onType: (type: unknown) => void;
}) {
  const description = feature["~:description"];
  const featureName = feature["~:name"];
  const level = feature["~:level"];
  const context = { name: typeof featureName === "string" ? featureName : undefined, level: typeof level === "number" ? level : undefined, resources };
  const reading = typeof description === "string" ? readFeatureText(description, context) : null;
  if (reading === null) return null;
  const { uses, type } = reading;
  const showUses = uses !== null && usesKind(feature["~:frequency"]) === "none";
  const typeOption = suggestedTypeOption(type, feature["~:type"], types);
  if (!showUses && !typeOption) return null;
  return (
    <div className="grid gap-[6px]">
      {showUses &&
        (uses.kind === "suggestion" ? (
          <Line
            match={uses.match}
            text={`Suggested: ${suggestedUsesText(uses.uses)}.`}
            onUse={() => onUses(suggestedUsesValue(uses.uses))}
            buttonName={`${name} interactivity: Use this`}
          />
        ) : (
          <Line match={uses.match} text="The text may describe interactivity, but gives no clear amount. Set it by hand." />
        ))}
      {type && typeOption && (
        <Line match={type.match} text={`Suggested type: ${typeOption[1]}.`} onUse={() => onType(typeOption[0])} buttonName={`${name} type: Use this`} />
      )}
    </div>
  );
}
