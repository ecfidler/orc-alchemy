// The preview of a resource card (homebrew-forms.md, "The preview of a resource"; ORC-477): the group as the sheet
// draws it, for an example character of the class at a level that the user can change. It calls the functions of the
// sheet: the 2014 engine evaluates the resource with the features of the form (evaluateStoredFeatures), sheetResources
// makes the count, and resourceBubbleProps (ResourceEntries.tsx) and ResourceGroup draw it. From ORC-478 the options of
// the resource show below it, drawn by the GroupOption of the sheet: the features with a cost that names the resource,
// and three picks of each selection whose picks spend it. The preview of a feature card with a cost is the group with
// that feature only. The buttons spend from a local count, and nothing is saved.

import { tag } from "@orc-alchemy/engine/2014/stored";
import { Button, Label, ResourceGroup, Select } from "@orc-alchemy/ui";
import { useLayoutEffect, useRef, useState } from "react";
import { maps } from "../../engine/content.ts";
import { engine2014, type StoredMap } from "../../engine/engine-2014.ts";
import type { SheetFeature } from "../../engine/sheet.ts";
import { toSheetFeature } from "../../engine/sheet-features-2014.ts";
import { useClosed } from "../../features/closing.ts";
import { PICK_COSTS_KEY } from "../../resources/pack-keys.ts";
import type { PackResourceRecord } from "../../resources/pack-resources.ts";
import { type CostSpend, type ResourceEntry, resourceEntries, type SheetResources, sheetResources } from "../../resources/sheet-resources.ts";
import { GroupOption } from "../FeaturesBox.tsx";
import { resourceBubbleProps } from "../ResourceEntries.tsx";
import { LEVELS } from "./amount-fields.tsx";
import { itemSelections, type SelectionInfo } from "./cost-form.ts";
import type { ItemRecord } from "./fields.tsx";
import { EXAMPLE_LEVEL, EXAMPLE_SCORE, exampleNumbers, itemOf } from "./uses-example.ts";

/** Where the example options of a preview come from: the features of the item with their costs, and its selections. */
export interface Examples {
  item: ItemRecord;
  /** The selections of the loaded packs, by key. */
  selections: Readonly<Record<string, SelectionInfo>>;
}

const NO_EXAMPLES: Examples = { item: {}, selections: {} };

/** The number of picks of a selection that the preview shows. */
const EXAMPLE_PICKS = 3;

/** The resource of a preview: its entry, its options as the sheet shows them, and the resources for the cost buttons. */
interface ExampleResource {
  entry: ResourceEntry;
  options: SheetFeature[];
  resources: SheetResources;
  /** The line under the preview that says which picks are examples, or "". */
  note: string;
}

/**
 * The resource of the record for an example character with `level` in its class (and its subclass, for a resource
 * of a subclass), as the sheet builds it, with the example options of `examples`, or undefined below the level of the
 * resource. Each ability score is EXAMPLE_SCORE.
 */
export function exampleResource(record: PackResourceRecord, level: number, spent: number, { item, selections }: Examples): ExampleResource | undefined {
  const { class: classKey, subclass: subclassKey, ...resource } = record;
  const stored = { ...itemOf(maps(item[tag("traits")])), [PICK_COSTS_KEY]: item[PICK_COSTS_KEY] ?? [] } as StoredMap;
  const picks = itemSelections(item).flatMap((selectionKey) =>
    (selections[selectionKey]?.options ?? []).slice(0, EXAMPLE_PICKS).map((pick) => ({ ...pick, selectionKey })),
  );
  const built = {
    ...engine2014().evaluateStoredFeatures(stored, { numbers: exampleNumbers(level, EXAMPLE_SCORE), classKey, subclassKey, resources: [resource], picks }),
    classLevels: { [classKey]: level },
  };
  const [shown] = built.resources;
  if (!shown) return undefined;
  const isOption = (id: string) => shown.options.some(({ featureId }) => featureId === id);
  const features = built.features
    .filter(({ id }) => isOption(id))
    .map((feature) => toSheetFeature(feature, { inventory: [] }, { level: feature.level ?? null, uses: feature.uses }));
  const play = { spent: { [shown.id]: spent } };
  const resources = sheetResources({ built, play }, { actions: [], bonusActions: [], reactions: [], traits: features });
  const [entry] = resourceEntries({ classes: [], features: resources.features, resources });
  const shownPicks = built.features.flatMap(({ id, pickGroup }) => (pickGroup !== undefined && isOption(id) ? [pickGroup] : []));
  return { entry: entry!, options: resources.features.traits, resources, note: picksNote(shownPicks, selections) };
}

/**
 * "The picks of Gadgets show here. These 3 options are examples.", for each selection whose picks the preview shows.
 * `picks` has the key of the selection of each pick.
 */
const picksNote = (picks: readonly string[], selections: Examples["selections"]): string =>
  [...new Set(picks)]
    .map((key) => {
      const n = picks.filter((pick) => pick === key).length;
      return `The picks of ${selections[key]?.name} show here. ${n === 1 ? "This option is an example." : `These ${n} options are examples.`}`;
    })
    .join(" ");

/**
 * The preview of the resource of the record, with its example level. name names the preview, such as "Resource 1".
 * examples gives the options below the resource; with none the group has its control and nothing below it. With
 * shortText, the text of the resource shows three lines and a "Show all" button: the text of a resource that the form
 * cannot change, such as the SRD text of a class resource in a subclass form (ORC-489).
 */
export function ResourcePreview({
  name,
  record,
  examples = NO_EXAMPLES,
  shortText = false,
}: {
  name: string;
  record: PackResourceRecord;
  examples?: Examples;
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
            {...resourceBubbleProps(shown.entry, { onUses: (_, next) => setSpent(next) })}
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
