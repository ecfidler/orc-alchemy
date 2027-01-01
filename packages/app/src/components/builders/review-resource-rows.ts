// The rows of the Review uses page for a resource and its options (ORC-480; docs/design/homebrew-forms.md, "Review
// uses page"): a resource row for each feature of a class or subclass whose text gives a resource (also a feature
// with a stored plain use, which the resource replaces), an option row for each feature whose text gives a cost, and
// one selection row for each selection whose picks all give the same cost. A feature of a druid circle whose text gives
// Wild Shape limits has a row too (ORC-658). The rules are those of the forms
// (suggested-resources.ts), with the context that the pack gives. The page computes the rows from the text each
// time, so a pack stored before this change gets them too. This module only reads a pack and makes the changed
// items; the page shows the rows (ReviewResourceRow.tsx), and review-uses.ts adds the plain uses.
import { isStoredMap, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { maps, trimmedString } from "../../engine/content.ts";
import type { ContentType, StoredMap, StoredPlugin } from "../../engine/engine-2014.ts";
import type { CreatureName } from "../../engine/monsters.ts";
import { DRUID } from "../../forms/circle-limits.ts";
import { readResource } from "../../resources/pack-resources.ts";
import {
  type CostResource,
  costResources,
  type FeatureCostValue,
  type PickCostValue,
  packSelections,
  type SelectionOption,
  withFeatureCost,
  withPickCost,
} from "./cost-form.ts";
import { type ItemRecord, setIn } from "./fields.tsx";
import { classResources } from "./ResourcesSection.tsx";
import { packResourceKeys } from "./resource-form.ts";
import { featureName, formItemContext, type ResourceLine, resourceLines, withResourcesOfFeatures } from "./resource-suggestion-form.ts";
import { type OptionSuggestion, type SelectionSuggestion, suggestItemResources, toResourceRecord } from "./suggested-resources.ts";
import { suggestWildShape, type WildShapeSuggestion, withFormSources } from "./suggested-wild-shape.ts";
import { RECHARGES, unitName, usesKind } from "./uses.ts";
import { withWildShape } from "./wild-shape-form.ts";
import { withPackCreatures } from "./wild-shape-pack.ts";

type Rec = StoredMap;

/** What the rows of a resource and its options have in common with a row of plain uses: where they are, and their names. */
interface RowBase {
  /** Names the row in its pack, as UsesRow id does, with the kind of the row at the end, so that it is never the id of a row of plain uses. */
  id: string;
  contentType: string;
  key: string;
  one: string;
  itemName: string;
  /** The name of the feature, or of the selection. */
  featureName: string;
  /** Names the row's controls: "<Item> <Feature>". */
  name: string;
  /** The class of the item, for the resource records: the class key, and the subclass key of a subclass item. */
  source: { classKey: string; subclass?: string };
  /** The name of the class, whose level a level amount counts. */
  className: string;
  /** The place of the row in its item: the index of the feature, or after the features for a selection. */
  place: number;
}

/** A feature whose text gives a resource. With a stored plain use, the resource replaces it. */
export interface ResourceRow extends RowBase {
  kind: "resource";
  line: ResourceLine;
  feature: Rec;
}

/** A feature whose text gives a cost. needs is the id of the resource row of a new resource, or undefined when the resource is there already, or for a spell slot. */
export interface OptionRow extends RowBase {
  kind: "option";
  option: OptionSuggestion;
  feature: Rec;
  needs: string | undefined;
  /** The Resource list of the Cost control: the resources of the item and of its class, and the new resources of the rows. */
  resources: CostResource[];
}

/** A selection whose picks all give the same cost. */
export interface SelectionRow extends RowBase {
  kind: "selection";
  selection: SelectionSuggestion;
  options: SelectionOption[];
  needs: string | undefined;
  resources: CostResource[];
}

/** A feature of a druid circle whose text gives Wild Shape limits (ORC-658). It has no fields: Save adds its rows to the part of the subclass. */
export interface WildShapeRow extends RowBase {
  kind: "wild-shape";
  suggestion: WildShapeSuggestion;
  feature: Rec;
}

export type ResourcePageRow = ResourceRow | OptionRow | SelectionRow | WildShapeRow;

/** The content types whose items store a resource, in the order of My Content. */
export const RESOURCE_HOLDERS: { type: ContentType; one: string }[] = [
  { type: "orcpub.dnd.e5/classes", one: "class" },
  { type: "orcpub.dnd.e5/subclasses", one: "subclass" },
];

/**
 * The parts of a row id (UsesRow id, RowBase id): the content type (not tagged), the item key (not tagged), the place
 * of the row in its item ("traits/<i>", "selections/<key>", or "" for a feat's own entry), the name of the feature or
 * the selection, and the kind of the row, which a row of plain uses does not have.
 */
export interface RowIdParts {
  type: string;
  key: string;
  at: string;
  name: string;
  kind?: ResourcePageRow["kind"];
}

/**
 * The id of a row: its parts as a JSON array, 4 parts for a row of plain uses and 5 for a row of a resource, an
 * option, a selection or Wild Shape limits. The skipped rows (state/skipped-uses.ts) keep these ids, so the format must not change.
 */
export function rowId({ type, key, at, name, kind }: RowIdParts): string {
  return JSON.stringify(kind === undefined ? [type, key, at, name] : [type, key, at, name, kind]);
}

const ROW_KINDS: readonly string[] = ["resource", "option", "selection", "wild-shape"] satisfies ResourcePageRow["kind"][];

/** The parts of a row id (rowId), or undefined for a text that is not a row id. */
export function parseRowId(id: string): RowIdParts | undefined {
  let parts: unknown;
  try {
    parts = JSON.parse(id);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parts) || (parts.length !== 4 && parts.length !== 5)) return undefined;
  if (!parts.every((part) => typeof part === "string")) return undefined;
  const [type, key, at, name, kind] = parts as string[];
  if (kind === undefined) return { type, key, at, name };
  return ROW_KINDS.includes(kind) ? { type, key, at, name, kind: kind as ResourcePageRow["kind"] } : undefined;
}

const title = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

/** The name of a class: of the class item of the pack, else from its key ("monk" is "Monk", as the SRD names it). */
function classNameOf(plugin: Rec, classKey: string): string {
  const classes = plugin[tag("orcpub.dnd.e5/classes")];
  const item = isStoredMap(classes) ? classes[tag(classKey)] : undefined;
  return (isStoredMap(item) && trimmedString(item[tag("name")])) || title(classKey) || "Class";
}

/** The rows of one item, in the order of its features, then its selections. */
function itemRows(plugin: Rec, holder: (typeof RESOURCE_HOLDERS)[number], key: string, item: Rec, creatures: () => readonly CreatureName[]): ResourcePageRow[] {
  const homebrew = { pack: plugin };
  const isClass = holder.type === "orcpub.dnd.e5/classes";
  const own = untag(item[tag("key")]) || untag(key);
  const classKey = isClass ? own : untag(item[tag("class")]) || "class";
  const subclass = isClass ? undefined : own;
  const source = { classKey, ...(subclass === undefined ? {} : { subclass }) };
  const className = classNameOf(plugin, classKey);
  const ofClass = isClass ? [] : classResources(classKey, homebrew);
  const known = costResources(item, classKey, subclass, ofClass, className);
  const selections = packSelections(homebrew);
  const suggestions = suggestItemResources(item, formItemContext(classKey, known, packResourceKeys(homebrew, classKey, subclass), selections));
  const lines = resourceLines(suggestions);
  const itemName = trimmedString(item[tag("name")]) || untag(key);
  const traits = maps(item[tag("traits")]);
  const nameOf = (i: number) => featureName(trimmedString(traits[i]?.[tag("name")]), i);
  const base = (kind: ResourcePageRow["kind"], place: number, name: string, at: string): RowBase => ({
    id: rowId({ type: holder.type, key: untag(key), at, name, kind }),
    contentType: tag(holder.type),
    key,
    one: holder.one,
    itemName,
    featureName: name,
    name: `${itemName} ${name}`,
    source,
    className,
    place,
  });
  const resourceRowId = new Map<string, string>();
  const rows: ResourcePageRow[] = [];
  for (const line of lines) {
    const i = line.resource.feature;
    const row: ResourceRow = { ...base("resource", i, nameOf(i), `traits/${i}`), kind: "resource", line, feature: traits[i] };
    resourceRowId.set(line.resource.key, row.id);
    rows.push(row);
  }
  // The Cost control lists the new resources too, as the resource rows would store them.
  const resources: CostResource[] = [
    ...known,
    ...lines.flatMap(({ resource }) => {
      const record = readResource(toResourceRecord(resource), classKey, subclass);
      return record ? [{ key: resource.key, label: resource.name || resource.unit.many, record }] : [];
    }),
  ];
  // An option of a new resource needs the row of that resource; an option of a stored or an SRD resource, or a spell slot, needs none.
  const needs = (cost: FeatureCostValue | PickCostValue) => ("resource" in cost ? resourceRowId.get(cost.resource) : undefined);
  for (const option of suggestions.options) {
    const i = option.feature;
    rows.push({ ...base("option", i, nameOf(i), `traits/${i}`), kind: "option", option, feature: traits[i], needs: needs(option.cost), resources });
  }
  for (const selection of suggestions.selections) {
    if (!selection.same) continue;
    const name = selection.name.trim() || selection.selection;
    rows.push({
      ...base("selection", traits.length, name, `selections/${selection.selection}`),
      kind: "selection",
      selection,
      options: selections[selection.selection]?.options ?? [],
      needs: needs(selection.cost),
      resources,
    });
  }
  if (subclass !== undefined && classKey === DRUID)
    for (const suggestion of suggestWildShape(item, creatures())) {
      const i = suggestion.feature;
      rows.push({ ...base("wild-shape", i, nameOf(i), `traits/${i}`), kind: "wild-shape", suggestion, feature: traits[i] });
    }
  // The rows of one feature, a resource before an option before Wild Shape limits, keep their order: the sort is stable.
  return rows.sort((a, b) => a.place - b.place);
}

/**
 * The resource, option, selection and Wild Shape rows of a stored pack (its plugin, Transit-encoded): the classes, then the
 * subclasses, by item key, each item in the order of its features, then its selections. `creatures` are those of the
 * content, for the other forms of a circle; the creatures of the pack itself count too.
 */
export function resourceRows(plugin: StoredPlugin, creatures: readonly CreatureName[]): ResourcePageRow[] {
  let all: readonly CreatureName[] | undefined;
  const allCreatures = () => {
    all ??= withPackCreatures(plugin as Rec, creatures);
    return all;
  };
  const rows: ResourcePageRow[] = [];
  for (const holder of RESOURCE_HOLDERS) {
    const items = (plugin as Rec)[tag(holder.type)];
    if (!isStoredMap(items)) continue;
    for (const key of Object.keys(items).sort()) {
      const item = items[key];
      if (isStoredMap(item)) rows.push(...itemRows(plugin as Rec, holder, key, item, allCreatures));
    }
  }
  return rows;
}

/** What the user set in a row of a resource or an option: checked or not, and the resource map, the cost or the cost of the picks. */
export type ResourceDraft =
  | { checked: boolean; kind: "resource"; resource: Rec }
  | { checked: boolean; kind: "option"; cost: FeatureCostValue }
  | { checked: boolean; kind: "selection"; cost: PickCostValue | undefined }
  | { checked: boolean; kind: "wild-shape" };

/** The draft that a row starts with: the suggestion, checked unless the row is skipped. */
export function startResourceDraft(row: ResourcePageRow, skipped: boolean): ResourceDraft {
  const checked = !skipped;
  if (row.kind === "resource") return { checked, kind: "resource", resource: toResourceRecord(row.line.resource) };
  if (row.kind === "option") return { checked, kind: "option", cost: row.option.cost };
  if (row.kind === "wild-shape") return { checked, kind: "wild-shape" };
  return { checked, kind: "selection", cost: row.selection.cost };
}

/** True when a draft stores something: a cost of None, and picks with no resource, store nothing. */
export const draftStores = (draft: ResourceDraft) =>
  draft.kind === "resource" || draft.kind === "wild-shape" || (draft.kind === "option" ? draft.cost.kind !== "none" : draft.cost !== undefined);

/**
 * The item with the drafts of its rows of a resource and an option, as the class forms write them: the cost of each
 * option feature (withFeatureCost) and of the picks of each selection (withPickCost), then each resource at the end of
 * the Resources, with its feature out of :traits, as "Use this" on a resource line does (withSuggestedResource). A
 * stored plain use of the feature goes with it. A resource also writes the costs of the picks of each of its selections
 * whose picks have different costs, which have no row, as the resource line of the form does. The item may have the
 * plain uses of its rows already: the features leave :traits last, so the paths of the other rows hold. The rows of the
 * Wild Shape limits go to the part of the subclass together, with the names of the features that the form's save writes.
 */
export function withResourceDrafts(item: StoredMap, drafts: readonly { row: ResourcePageRow; draft: ResourceDraft }[]): StoredMap {
  let next = item as ItemRecord;
  for (const { row, draft } of drafts) {
    if (row.kind === "option" && draft.kind === "option") {
      const trait = maps(next[tag("traits")])[row.option.feature];
      if (trait) next = setIn(next, ["traits", row.option.feature], withFeatureCost(trait, draft.cost)) as ItemRecord;
    }
    if (row.kind === "selection" && draft.kind === "selection") next = withPickCost(next, row.selection.selection, draft.cost);
    if (row.kind === "resource") for (const s of rowlessSelections(row)) next = withPickCost(next, s.selection, s.cost);
  }
  const limits = drafts.flatMap(({ row }) => (row.kind === "wild-shape" ? [row.suggestion] : []));
  if (limits.length > 0) next = withWildShape(next, limits);
  const added = drafts.flatMap(({ row, draft }) => (row.kind === "resource" && draft.kind === "resource" ? [{ row, resource: draft.resource }] : []));
  if (added.length > 0)
    next = withResourcesOfFeatures(
      next,
      added.map(({ row }) => row.line.resource.feature),
      added.map(({ resource }) => resource),
    );
  return withFormSources(next);
}

/** The selections of the resource of a row whose picks have different costs: they have no row, and the resource row writes their costs. */
export const rowlessSelections = (row: ResourceRow) => row.line.selections.filter((s) => !s.same);

/** The stored plain use of a feature in words, for the row whose resource replaces it: "1 use, long rest", "Scaled uses, short rest". */
export function storedUsesText(feature: Rec): string {
  const frequency = feature[tag("frequency")];
  const amount = isStoredMap(frequency) ? frequency[tag("amount")] : undefined;
  const uses =
    usesKind(frequency) === "scaled" ? "Scaled uses" : `${typeof amount === "number" ? amount : 1} ${amount === undefined || amount === 1 ? "use" : "uses"}`;
  const unit = unitName(frequency);
  const rest = RECHARGES.find(([name]) => name === unit)?.[1] ?? unit?.replace(/-/g, " ");
  return rest ? `${uses}, ${rest.toLowerCase()}` : uses;
}
