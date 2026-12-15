// The Cost control of a feature card of the class form and the subclass form (homebrew-forms.md, "The Cost control";
// ORC-478), as in row 4 of the prototype "Resource section of the class forms": None / A resource / A spell slot,
// after Uses. A resource shows the Resource and Amount selects; a spell slot has no other field. The control writes
// :orc-alchemy.content/cost of the feature (cost-form.ts). The preview of a feature with a cost is the group of its
// resource with only that feature below it (FeaturePreview); a feature with no cost shows itself, as today. When the
// text of a feature with no cost gives a cost of a resource of the list, or of a spell slot, a yellow line below the
// control suggests it (ORC-480; homebrew-forms.md, "In the form").
import { SegmentedToggle } from "@orc-alchemy/ui";
import { useEffect, useId, useState } from "react";
import { tag } from "../../engine/content.ts";
import { LabelAbove } from "./amount-fields.tsx";
import {
  COST_AMOUNTS,
  COST_KINDS,
  type CostAmount,
  type CostResource,
  type CostSource,
  type FeatureCostValue,
  featureCost,
  resourceExamples,
  resourceOptions,
} from "./cost-form.ts";
import { Help, type ItemRecord, SelectField } from "./fields.tsx";
import { ResourcePreview } from "./resource-preview.tsx";
import { costLineText } from "./resource-suggestion-form.ts";
import { SuggestionLine } from "./SuggestionLines.tsx";
import type { OptionSuggestion } from "./suggested-resources.ts";
import { UsesPreview } from "./UsesControl.tsx";

/** What the Cost control of a form needs: the Resource list, and the class of the features. */
export interface CostContext {
  resources: CostResource[];
  source: CostSource;
}

/** The cost that "A resource" stores first: the resource with the key, at 1 for each use. */
const firstCost = (resource: string): FeatureCostValue => ({ kind: "resource", resource, amount: 1 });

/**
 * The Cost control of the feature `trait`. name names the feature, such as "Feature 2". onChange gets the new cost.
 * With no resource in the list, "A resource" says where to add one, and stores nothing. When a resource comes to the
 * list after that, the control stores the first resource, and the selects show. suggestion is the cost that the text
 * of the feature gives (costLines): while the feature has no cost, a line below the control shows it, and its "Use
 * this" stores it. With disabled, the control takes no input and shows no suggestion.
 */
export function CostControl({
  name,
  trait,
  resources,
  onChange,
  suggestion,
  disabled,
}: {
  name: string;
  trait: ItemRecord;
  resources: readonly CostResource[];
  onChange: (cost: FeatureCostValue) => void;
  suggestion?: OptionSuggestion;
  disabled?: boolean;
}) {
  const nameId = useId();
  const cost = featureCost(trait);
  // "A resource" pressed while the form has no resource: nothing to store yet.
  const [noResource, setNoResource] = useState(false);
  const waiting = noResource && cost.kind === "none";
  const first = resources[0]?.key;
  useEffect(() => {
    if (!waiting || first === undefined) return;
    setNoResource(false);
    onChange(firstCost(first));
  }, [waiting, first, onChange]);
  const kind = waiting ? "resource" : cost.kind;
  const press = (next: FeatureCostValue["kind"]) => {
    setNoResource(next === "resource" && resources.length === 0);
    if (next === "resource") {
      if (first !== undefined) onChange(firstCost(first));
    } else onChange({ kind: next });
  };
  return (
    <div className="grid gap-2 border-t border-dashed border-rule-strong pt-[10px]">
      <span id={nameId} hidden>
        {name}
      </span>
      <div className="flex flex-wrap items-end gap-x-[14px] gap-y-[10px]">
        <LabelAbove label="Cost" nameId={nameId}>
          {(labelledBy) => <SegmentedToggle aria-labelledby={labelledBy} options={COST_KINDS} value={kind} onValueChange={press} disabled={disabled} />}
        </LabelAbove>
        {cost.kind === "resource" && (
          <>
            <SelectField
              label="Resource"
              name={`${name} cost resource`}
              value={cost.resource}
              options={resourceOptions(resources, cost.resource)}
              disabled={disabled}
              onSelect={(resource) => onChange({ ...cost, resource: String(resource) })}
            />
            <SelectField
              label="Amount"
              name={`${name} cost amount`}
              value={cost.amount}
              options={COST_AMOUNTS}
              disabled={disabled}
              onSelect={(amount) => onChange({ ...cost, amount: amount as CostAmount })}
            />
          </>
        )}
        {cost.kind === "slot" && <span className="pb-[6px] font-sans text-[13px] text-ink-muted">The player chooses the slot level on the sheet.</span>}
      </div>
      {kind === "resource" && cost.kind === "none" && <Help>This class has no resource yet. Add one in the Resources section, then choose it here.</Help>}
      {suggestion && !disabled && cost.kind === "none" && (
        <SuggestionLine
          // A name prefix has no sentence: the name gives the cost.
          lead={suggestion.match ? undefined : "The name is"}
          quote={suggestion.match?.quote ?? suggestion.name}
          text={costLineText(suggestion.cost, resources)}
          onUse={() => onChange(suggestion.cost)}
          buttonName={`${name} cost: Use this`}
        />
      )}
    </div>
  );
}

/**
 * The preview of a feature card in the class form and the subclass form: for a feature with a cost that names a
 * resource of the list, the group of the resource with only that feature below it; else the uses preview of the
 * feature. levelName is as for UsesPreview.
 */
export function FeaturePreview({ name, trait, levelName, cost }: { name: string; trait: ItemRecord; levelName: string | null; cost: CostContext }) {
  const value = featureCost(trait);
  const record = value.kind === "resource" ? cost.resources.find((r) => r.key === value.resource)?.record : undefined;
  if (value.kind !== "resource" || !record) return <UsesPreview name={name} feature={trait} levelName={levelName} cost={value.kind !== "none"} />;
  return (
    <ResourcePreview
      // A new resource starts a new preview, with the example level of that resource.
      key={record.key}
      name={name}
      record={record}
      // In a subclass form, a resource of the class is not of this form, so its text is short (ORC-489).
      shortText={cost.source.subclass !== undefined && record.subclass === undefined}
      examples={(numbers) => resourceExamples({ [tag("traits")]: [trait] }, record.key, cost.source, {}, numbers)}
    />
  );
}
