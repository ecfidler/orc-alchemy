// The preview of a resource card (homebrew-forms.md, "The preview of a resource"; ORC-477): the group as the sheet
// draws it, for an example character of the class at a level that the user can change. It calls the functions of the
// sheet: characterResources (resources.ts) gives the count, the die, the facts and the rest rules at the level, and
// resourceBubbleProps (ResourceEntries.tsx) and ResourceGroup draw them. From ORC-478 the options of the resource
// show below it, drawn by the GroupOption of the sheet: the features with a cost that names the resource, and three
// picks of each selection whose picks spend it (cost-form.ts resourceExamples). The preview of a feature card with a
// cost is the group with that feature only. The buttons spend from a local count, and nothing is saved.
import { Button, Label, ResourceGroup, Select } from "@orc-alchemy/ui";
import { useLayoutEffect, useRef, useState } from "react";
import type { Sheet } from "../../engine/sheet.ts";
import { allFeatures } from "../../engine/sheet-features.ts";
import { ABILITIES } from "../../engine/sheet-text.ts";
import { exampleNumbers } from "../../engine/uses-preview.ts";
import { useClosed } from "../../features/closing.ts";
import { type AmountNumbers, UNLIMITED } from "../../resources/amount.ts";
import { NO_PACK_RESOURCES, type PackResourceRecord } from "../../resources/pack-resources.ts";
import { characterResources, type ResourceSheet } from "../../resources/resources.ts";
import type { CostSpend, ResourceEntry, SheetResources } from "../../resources/sheet-resources.ts";
import { GroupOption } from "../FeaturesBox.tsx";
import { resourceBubbleProps } from "../ResourceEntries.tsx";
import { LEVELS } from "./amount-fields.tsx";
import { NO_EXAMPLES, type ResourceExamples } from "./cost-form.ts";
import { EXAMPLE_LEVEL, EXAMPLE_SCORE } from "./uses-example.ts";

const NO_FEATURES: Sheet["features"] = { actions: [], bonusActions: [], reactions: [], traits: [] };

/** The example options of a preview at the numbers of its example character. */
export type ExamplesAt = (numbers: AmountNumbers) => ResourceExamples;

/** The resource of a preview: its entry, its options as the sheet shows them, and the resources for the cost buttons. */
interface ExampleResource {
  entry: ResourceEntry;
  options: Sheet["features"]["traits"];
  resources: SheetResources;
  /** The line under the preview that says which picks are examples, or "". */
  note: string;
}

/**
 * The resource of the record for an example character with `level` in its class (and its subclass, for a resource
 * of a subclass), as the sheet builds it, with the example options of `examples`, or undefined below the level of the
 * resource. Each ability score is EXAMPLE_SCORE.
 */
export function exampleResource(
  record: PackResourceRecord,
  level: number,
  spent: number,
  examples: ExamplesAt = () => NO_EXAMPLES,
): ExampleResource | undefined {
  const numbers = exampleNumbers(level, EXAMPLE_SCORE);
  const { features, options } = examples(numbers);
  const sheet: ResourceSheet = {
    features: { ...NO_FEATURES, traits: features },
    classes: [{ key: record.class, name: record.class, level, hitDie: 6, subclass: record.subclass ?? null }],
    abilities: ABILITIES.map((ability) => ({ ability, score: EXAMPLE_SCORE, modifier: numbers.abilityModifier(ability), save: 0, saveProficient: false })),
    proficiencyBonus: numbers.proficiencyBonus,
  };
  const pack = { data: { ...NO_PACK_RESOURCES, resources: [record], options }, subclasses: { [record.class]: record.subclass } };
  const built = characterResources(sheet, { resources: [], slotCosts: [] }, pack);
  const resource = built.resources[0];
  if (!resource) return undefined;
  const { count } = resource;
  const left = count.amount === UNLIMITED ? 0 : Math.min(spent, count.amount);
  const shown = allFeatures(built.features);
  return {
    entry: { resource, count, spent: left },
    options: resource.options.flatMap((id) => shown.filter((f) => f.id === id).slice(0, 1)),
    resources: { ...built, spent: { [count.id]: left }, oldKeys: [] },
    note: picksNote(features.filter((f) => resource.options.includes(f.id))),
  };
}

/**
 * "The picks of Gadgets show here. These 3 options are examples.", for each selection whose picks the preview shows.
 * options are the example features before the resource takes them into its group.
 */
function picksNote(options: ExampleResource["options"]): string {
  const groups = [...new Set(options.flatMap((f) => (f.group?.kind === "pick" ? [f.group.name] : [])))];
  return groups
    .map((name) => {
      const n = options.filter((f) => f.group?.kind === "pick" && f.group.name === name).length;
      return `The picks of ${name} show here. ${n === 1 ? "This option is an example." : `These ${n} options are examples.`}`;
    })
    .join(" ");
}

/**
 * The preview of the resource of the record, with its example level. name names the preview, such as "Resource 1".
 * examples gives the options below the resource; with none the group has its control and nothing below it. With
 * shortText, the text of the resource shows three lines and a "Show all" button: the text of a resource that the form
 * cannot change, such as the SRD text of a class resource in a subclass form (ORC-489).
 */
export function ResourcePreview({
  name,
  record,
  examples,
  shortText = false,
}: {
  name: string;
  record: PackResourceRecord;
  examples?: ExamplesAt;
  shortText?: boolean;
}) {
  const [level, setLevel] = useState(() => Math.max(EXAMPLE_LEVEL, record.level));
  const [spent, setSpent] = useState(0);
  const { closer } = useClosed();
  const box = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  // The button shows only when the text is longer than its three lines. Each render measures, because the example level
  // and the width of the page change the text.
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    if (!shortText || all) return;
    const body = box.current?.querySelector(".ui-use-bubble-body");
    setLong(body ? body.scrollHeight > body.clientHeight + 1 : false);
  });
  const shown = exampleResource(record, level, spent, examples);
  // A cost button spends from the local count; an Unlimited resource has no count to change.
  const onCost = (spend: CostSpend) => {
    if ("id" in spend && spend.spent !== null) setSpent(spend.spent);
  };
  return (
    <div className="grid gap-[6px]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Label>Preview</Label>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-ink-muted">
          Example: level
          <Select aria-label={`${name} example level`} value={level} options={LEVELS.map((n) => [n, String(n)])} onValueChange={setLevel} className="text-xs" />
        </span>
      </div>
      <div
        ref={box}
        role="group"
        aria-label={`${name} preview`}
        data-short={shortText && !all ? "" : undefined}
        className="grid border-[1.5px] border-ink bg-paper px-3 pt-2 pb-3 text-[14.5px] data-[short]:[&_.ui-resource-group-head_.ui-use-bubble-body]:line-clamp-3"
      >
        {shown ? (
          <ResourceGroup
            {...resourceBubbleProps(shown.entry, (_, next) => setSpent(next))}
            options={
              shown.options.length > 0
                ? shown.options.map((option) => (
                    <GroupOption
                      key={option.id}
                      feature={option}
                      group={shown.entry.resource.name}
                      costs={{ resources: shown.resources, onCost }}
                      closer={closer}
                    />
                  ))
                : null
            }
          />
        ) : (
          <span className="font-sans text-[13px] text-ink-muted">
            A level {level} character does not have it. It starts at level {record.level}.
          </span>
        )}
      </div>
      {shortText && long && (
        <div>
          <Button
            variant="link"
            className="text-[14.5px]"
            aria-expanded={all}
            aria-label={`${all ? "Show less" : "Show all"} of ${record.name}`}
            onClick={() => setAll(!all)}
          >
            {all ? "Show less" : "Show all"}
          </Button>
        </div>
      )}
      {shown?.note && <p className="font-sans text-[13px] text-ink-muted">{shown.note}</p>}
    </div>
  );
}
