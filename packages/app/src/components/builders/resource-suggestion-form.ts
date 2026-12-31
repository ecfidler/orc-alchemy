// What the class and subclass forms show and write for the suggested resources and costs (ORC-480;
// docs/design/homebrew-forms.md, "In the form"). The rules are in suggested-resources.ts and suggested-uses.ts (ORC-479);
// this module turns their result into the lines of the form: the words of a line, which lines show, and the item that
// "Use this" makes. The Review uses page and the import log can use the same words and the same changes.

import { tag } from "@orc-alchemy/engine/2014/stored";
import { maps } from "../../engine/content.ts";
import type { StoredMap } from "../../engine/engine-2014.ts";
import { ABILITY_NAMES } from "../../engine/sheet-text.ts";
import { RESOURCES_KEY } from "../../resources/pack-keys.ts";
import { readResource } from "../../resources/pack-resources.ts";
import { type CostResource, type SelectionInfo, withFeatureCost, withPickCost } from "./cost-form.ts";
import type { ItemRecord } from "./fields.tsx";
import { resourceSentenceParts, stepsText, storedResources } from "./resource-form.ts";
import {
  type ItemContext,
  type ItemSuggestions,
  type KnownResource,
  type OptionSuggestion,
  type ResourceSuggestion,
  type SelectionSuggestion,
  toResourceRecord,
} from "./suggested-resources.ts";
import type { SuggestedUses } from "./suggested-uses.ts";
import type { SuggestedUnit } from "./suggestion-text.ts";

/** The rest of each unit, as the Recharges toggle names it: the unit `day` is "dawn". */
const UNIT_TEXT: Record<SuggestedUnit, string> = { "short-rest": "short rest", "long-rest": "long rest", day: "dawn" };

/** "1 use", "2 uses". */
export const countOfUses = (n: number) => `${n} ${n === 1 ? "use" : "uses"}`;

/**
 * The suggested uses in words: "1 use, short rest", "1 use (2 at level 17), long rest", "Proficiency bonus uses, long
 * rest", "Wisdom modifier uses (minimum 1), long rest".
 */
export function suggestedUsesText({ amount, unit, steps }: SuggestedUses): string {
  const uses =
    steps && steps.length > 0
      ? stepsText(steps, countOfUses, String)
      : amount.kind === "fixed"
        ? countOfUses(amount.n)
        : amount.kind === "prof"
          ? "Proficiency bonus uses"
          : `${ABILITY_NAMES[amount.ability]} modifier uses (minimum 1)`;
  return `${uses}, ${UNIT_TEXT[unit]}`;
}

/**
 * The context of the rules in a form: the class key, the resources of the Cost control (the resources of the item
 * and of its class), the keys of the other resources of the class that a new key must not take, and the selections of
 * the loaded packs.
 */
export function formItemContext(
  classKey: string,
  resources: readonly CostResource[],
  takenKeys: readonly string[] = [],
  selections: Readonly<Record<string, SelectionInfo>> = {},
): ItemContext {
  const known: KnownResource[] = resources.map((r) => ({ key: r.key, name: r.record?.name ?? r.label, ...(r.record?.unit ? { unit: r.record.unit } : {}) }));
  // A key alone has no name and no unit: it only keeps a new key unique.
  const keys = takenKeys.filter((key) => !known.some((r) => r.key === key)).map((key) => ({ key, name: "" }));
  return { classKey, classResources: [...known, ...keys], selections };
}

/** One resource line: the resource, and the options and the selections whose cost names it. */
export interface ResourceLine {
  resource: ResourceSuggestion;
  options: OptionSuggestion[];
  selections: SelectionSuggestion[];
  /** The number of options: each option feature, and each pick of each selection. */
  count: number;
}

/** The resource lines of the suggestions of an item: one for each resource, with the options that name it. */
export function resourceLines({ resources, options, selections }: ItemSuggestions): ResourceLine[] {
  return resources.map((resource) => {
    const own = options.filter((o) => o.cost.kind === "resource" && o.cost.resource === resource.key);
    const picks = selections.filter((s) => s.cost.resource === resource.key);
    return { resource, options: own, selections: picks, count: own.length + picks.reduce((n, s) => n + s.picks.length, 0) };
  });
}

/** "3 options", "1 option". */
export const optionsText = (n: number) => `${n} ${n === 1 ? "option" : "options"}`;

/** The name of a feature, or "Feature 3" when it has none: `feature` is its index in :traits. */
export const featureName = (name: string, feature: number) => name.trim() || `Feature ${feature + 1}`;

/** The name of the feature of a line in a sentence: "“Focus”", or "Feature 3" when it has no name. */
export const featureLabel = (name: string, feature: number) => (name.trim() === "" ? featureName(name, feature) : `“${name.trim()}”`);

/**
 * The suggestion of a resource line: "Suggested: a resource, 4 focus points, short rest. It has 3 options." The values
 * are those of the resource that "Use this" stores, in the words of the resource summary. className names the class,
 * for an amount by the class level.
 */
export function resourceLineText(line: ResourceLine, source: { classKey: string; subclass?: string }, className: string): string {
  const options = line.count === 0 ? "" : ` It has ${optionsText(line.count)}.`;
  return `Suggested: ${["a resource", ...resourceParts(toResourceRecord(line.resource), source, className)].join(", ")}.${options}`;
}

/** The parts of a stored resource map in a sentence (resourceSentenceParts), or none when it does not read. */
export function resourceParts(resource: StoredMap, source: { classKey: string; subclass?: string }, className: string): string[] {
  const record = readResource(resource, source.classKey, source.subclass);
  return record ? resourceSentenceParts(record, className) : [];
}

/**
 * The item after "Use this" on a resource line: the resource from the feature (toResourceRecord) at the end of the
 * Resources, the cost of each option and each selection of the line, and the feature out of the Features list. A
 * stored plain use of the feature goes with it.
 */
export function withSuggestedResource(item: ItemRecord, line: ResourceLine): ItemRecord {
  const traits = maps(item[tag("traits")]).map((trait, i) => {
    const option = line.options.find((o) => o.feature === i);
    return option ? withFeatureCost(trait, option.cost) : trait;
  });
  let next = withResourcesOfFeatures({ ...item, [tag("traits")]: traits }, [line.resource.feature], [toResourceRecord(line.resource)]);
  for (const s of line.selections) next = withPickCost(next, s.selection, s.cost);
  return next;
}

/**
 * The item with the features at the indexes out of :traits and the resource maps at the end of its Resources, as a
 * resource from a feature is stored. A stored plain use of a feature goes with it.
 */
export function withResourcesOfFeatures(item: ItemRecord, features: readonly number[], resources: readonly StoredMap[]): ItemRecord {
  const traits = item[tag("traits")];
  return {
    ...item,
    ...(Array.isArray(traits) ? { [tag("traits")]: traits.filter((_, i) => !features.includes(i)) } : {}),
    [RESOURCES_KEY]: [...storedResources(item), ...resources],
  };
}

/** The toast after "Use this" on a resource line: "Focus is a resource now, with 3 options." */
export function resourceToast(line: ResourceLine): string {
  return `${featureName(line.resource.name, line.resource.feature)} is a resource now${line.count === 0 ? "" : `, with ${optionsText(line.count)}`}.`;
}

/**
 * The cost line of each feature, by its index in :traits: an option whose resource is in the Resource list of the Cost
 * control already, or a spell slot. An option of a new resource is on the resource line instead.
 */
export function costLines({ options }: ItemSuggestions, resources: readonly CostResource[]): Map<number, OptionSuggestion> {
  const listed = (cost: OptionSuggestion["cost"]) => cost.kind === "slot" || resources.some((r) => r.key === cost.resource);
  return new Map(options.filter((o) => listed(o.cost)).map((o) => [o.feature, o]));
}

/** The suggestion of a cost line: "Suggested: a cost of 2 ki points.", "… a cost of 1 use of Channel Divinity.", "… a cost of a spell slot." */
export function costLineText(cost: OptionSuggestion["cost"], resources: readonly CostResource[]): string {
  if (cost.kind === "slot") return "Suggested: a cost of a spell slot.";
  const resource = resources.find((r) => r.key === cost.resource);
  const name = resource?.record?.name ?? resource?.label ?? cost.resource;
  const unit = resource?.record?.unit;
  const { amount } = cost;
  if (amount === "choice") return `Suggested: a cost in ${unit?.many ?? `uses of ${name}`}, as many as the player chooses.`;
  if (amount === "free") return `Suggested: no cost of ${name}.`;
  return `Suggested: a cost of ${amount} ${unit ? (amount === 1 ? unit.one : unit.many) : `${amount === 1 ? "use" : "uses"} of ${name}`}.`;
}
