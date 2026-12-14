// The costs of the class form and the subclass form as the form stores them (homebrew-forms.md, "Cost";
// features-and-traits.md, "A resource in a pack" and "An option and its cost"; ORC-478). The cost of a feature is
// :orc-alchemy.content/cost on the feature, and the cost of the picks of a selection is a map of the vector
// :orc-alchemy.content/pick-costs of the item, in the Transit-JSON form of the store. pack-resources.ts reads them and
// pack-writer.ts writes them. The functions here give the values of the controls from the two keys and back, give the Resource list of the Cost control, count the options of a
// resource for its card, move the costs to a new resource key, and give the example options of the preview of a
// resource.
import { maps, nameToKw, tag, untag } from "../../engine/content.ts";
import type { FeatureCost, FeatureSource } from "../../engine/feature-identity.ts";
import { featureId, pickGroup } from "../../engine/feature-path.ts";
import type { SheetFeature } from "../../engine/sheet.ts";
import { previewFeature } from "../../engine/uses-preview.ts";
import type { AmountNumbers } from "../../resources/amount.ts";
import { COST_KEY, PICK_COSTS_KEY } from "../../resources/pack-keys.ts";
import {
  enabledPlugins,
  itemsOf,
  type PackOption,
  type PackResourceRecord,
  readFeatureCost,
  readPickCosts,
  readResource,
  type StoredCost,
} from "../../resources/pack-resources.ts";
import { withResourceRefs, writeFeatureCost, writePickCosts } from "../../resources/pack-writer.ts";
import { type ItemRecord, numbers, type Options, range } from "./fields.tsx";
import { storedResources } from "./resource-form.ts";

type Rec = Record<string, unknown>;

/** The amount of a cost: a number, "choice" for a number that the player chooses, or "free" for no cost. */
export type CostAmount = number | "choice" | "free";

/** The amount of the cost of one pick: a number, or "choice" for a number that the player chooses. A pick has no "No cost" of its own. */
type PickAmount = Exclude<CostAmount, "free">;

/** The cost of a feature as the Cost control shows it. */
export type FeatureCostValue = { kind: "none" } | { kind: "slot" } | { kind: "resource"; resource: string; amount: CostAmount };

/** The segments of the Cost toggle. */
export const COST_KINDS: [FeatureCostValue["kind"], string][] = [
  ["none", "None"],
  ["resource", "A resource"],
  ["slot", "A spell slot"],
];

/** The options of an Amount select: No cost, 1 to 10, and The player chooses. */
export const COST_AMOUNTS: Options = [["free", "No cost"], ...numbers(range(1, 11)), ["choice", "The player chooses"]];

/** The value of an option that has the amount of the other picks of its selection. */
export const AS_THE_OTHERS = "same";

/** The options of the amount of one pick: As the others, 1 to 10, and The player chooses. A pick has no "No cost" of its own. */
export const PICK_AMOUNTS: Options = [[AS_THE_OTHERS, "As the others"], ...numbers(range(1, 11)), ["choice", "The player chooses"]];

/** A cost of the reader as a cost amount: a number, "choice" for a number that the player chooses, or "free" for no cost. */
const costAmount = (cost: FeatureCost | undefined): CostAmount => (cost?.kind === "fixed" ? cost.amount : cost?.kind === "chosen" ? "choice" : "free");

/** The amount of one pick as a cost of the reader. */
const pickCostOf = (amount: PickAmount): FeatureCost => (amount === "choice" ? { kind: "chosen" } : { kind: "fixed", amount });

/** A cost amount as a cost of the reader, or undefined for no cost. */
const toCost = (amount: CostAmount): FeatureCost | undefined => (amount === "free" ? undefined : pickCostOf(amount));

/** The value of the Cost control as the cost that the writer stores (writeFeatureCost), or undefined for no cost. */
function toStoredCost(value: FeatureCostValue): StoredCost | undefined {
  if (value.kind === "none") return undefined;
  if (value.kind === "slot") return { slot: true };
  const cost = toCost(value.amount);
  return { resource: value.resource, ...(cost ? { cost } : {}) };
}

/** The cost of a stored feature, as the reader (readFeatureCost) reads it. A cost map that is not valid is no cost. */
export function featureCost(trait: ItemRecord): FeatureCostValue {
  const cost = readFeatureCost(trait);
  if (!cost) return { kind: "none" };
  return "slot" in cost ? { kind: "slot" } : { kind: "resource", resource: cost.resource, amount: costAmount(cost.cost) };
}

/** The feature with a new cost (writeFeatureCost). No cost removes the key. */
export function withFeatureCost(trait: ItemRecord, value: FeatureCostValue): ItemRecord {
  const { [COST_KEY]: _cost, ...rest } = trait;
  const cost = toStoredCost(value);
  return cost ? { ...rest, [COST_KEY]: writeFeatureCost(cost) } : rest;
}

/** A resource in the Resource list of the Cost control: its key, its text, and its record for the preview when it is valid. */
export interface CostResource {
  key: string;
  label: string;
  record?: PackResourceRecord;
}

/**
 * The Resource list of the form (homebrew-forms.md, "The Cost control"): the resources of the item, then those of its
 * class, `ofClass`, each with the name of the class: "Ki (Monk)". In a subclass of an SRD class, ofClass has the SRD
 * resource. classKey and subclass give the class of the records of the item.
 */
export function costResources(
  item: ItemRecord,
  classKey: string,
  subclass: string | undefined,
  ofClass: readonly PackResourceRecord[],
  className: string,
): CostResource[] {
  const own = storedResources(item).flatMap((stored, i): CostResource[] => {
    const key = untag(stored[tag("key")]);
    if (key === "") return [];
    const record = readResource(stored, classKey, subclass);
    const name = String(stored[tag("name")] ?? "").trim();
    return [{ key, label: name || `Resource ${i + 1}`, ...(record ? { record } : {}) }];
  });
  const known = new Set(own.map((r) => r.key));
  const fromClass = ofClass.filter((r) => !known.has(r.key)).map((record) => ({ key: record.key, label: `${record.name} (${className})`, record }));
  return [...own, ...fromClass];
}

/** The options of a Resource select: the list, and a stored key that the list does not have, so that the select shows it. */
export function resourceOptions(resources: readonly CostResource[], stored: string | undefined): Options {
  const options: Options = resources.map((r) => [r.key, r.label]);
  return stored === undefined || stored === "" || resources.some((r) => r.key === stored) ? options : [...options, [stored, `${stored} (no such resource)`]];
}

/** An option of a selection: its name and its text. */
export interface SelectionOption {
  name: string;
  text: string;
}

/** A selection of the loaded packs: its name and its options. */
export interface SelectionInfo {
  name: string;
  options: SelectionOption[];
}

/** The selections of the loaded packs, by key (a map of pack name to plugin, Transit-JSON). A pack item with the same key replaces one before it. A pack or an item that the old app's flag turns off is left out, as the reader leaves it out. */
export function packSelections(homebrew: unknown): Record<string, SelectionInfo> {
  const out: Record<string, SelectionInfo> = {};
  for (const plugin of enabledPlugins(homebrew))
    for (const item of itemsOf(plugin, "orcpub.dnd.e5/selections")) {
      const key = untag(item[tag("key")]);
      const options = maps(item[tag("options")]).map((o) => ({ name: String(o[tag("name")] ?? ""), text: String(o[tag("description")] ?? "") }));
      if (key !== "") out[key] = { name: String(item[tag("name")] ?? key), options: options.filter((o) => o.name !== "") };
    }
  return out;
}

/** The keys of the selections that the item gives picks of, once each, in the order of its Selections rows. */
export const itemSelections = (item: ItemRecord): string[] => [
  ...new Set(
    maps(item[tag("level-selections")])
      .map((row) => untag(row[tag("type")]))
      .filter((key) => key !== ""),
  ),
];

/** The costs of the picks of one selection as the cost block shows them: the resource, the amount of all the picks, and the picks with their own amount, by name. */
export interface PickCostValue {
  resource: string;
  amount: CostAmount;
  picks: Record<string, PickAmount>;
}

const pickEntries = (item: ItemRecord): Rec[] => maps(item[PICK_COSTS_KEY]);
const selectionOf = (entry: Rec) => untag(entry[tag("selection")]);

/** The costs of the picks of a selection, as the reader (readPickCosts) reads them, or undefined when the block has no resource. */
export function pickCost(item: ItemRecord, selection: string): PickCostValue | undefined {
  const entry = pickEntries(item).find((e) => selectionOf(e) === selection);
  const read = entry && readPickCosts(entry);
  if (!read) return undefined;
  const picks: PickCostValue["picks"] = {};
  for (const [name, cost] of Object.entries(read.option.costs)) {
    const amount = costAmount(cost);
    if (amount !== "free") picks[name] = amount;
  }
  return { resource: read.resource, amount: costAmount(read.option.cost), picks };
}

/** The item with the costs of the picks of a selection (writePickCosts). undefined (no resource) removes the map, and the vector goes with its last map. */
export function withPickCost(item: ItemRecord, selection: string, value: PickCostValue | undefined): ItemRecord {
  const others = pickEntries(item).filter((e) => selectionOf(e) !== selection);
  const at = pickEntries(item).findIndex((e) => selectionOf(e) === selection);
  let entries = others;
  if (value) {
    const costs: Record<string, FeatureCost> = {};
    for (const [name, amount] of Object.entries(value.picks)) costs[name] = pickCostOf(amount);
    const all = toCost(value.amount);
    const entry = writePickCosts(value.resource, { selection, costs, ...(all ? { cost: all } : {}) });
    // The map keeps its place in the vector.
    entries = [...others];
    entries.splice(at < 0 ? entries.length : at, 0, entry);
  }
  const { [PICK_COSTS_KEY]: _old, ...rest } = item;
  return entries.length > 0 ? { ...rest, [PICK_COSTS_KEY]: entries } : rest;
}

/** The item without the costs of the picks of each selection that no Selections row gives. The forms call it at Save (BuilderType.toStore). */
export function withoutUnusedPickCosts(item: ItemRecord): ItemRecord {
  const used = new Set(itemSelections(item));
  const entries = pickEntries(item);
  const kept = entries.filter((e) => used.has(selectionOf(e)));
  if (kept.length === entries.length) return item;
  const { [PICK_COSTS_KEY]: _old, ...rest } = item;
  return kept.length > 0 ? { ...rest, [PICK_COSTS_KEY]: kept } : rest;
}

/**
 * The number of options of a resource of the form (homebrew-forms.md, "The resource card"): each feature of the item
 * with a cost that names it, and each option of each selection whose pick costs name it, when a Selections row gives
 * the selection.
 */
export function optionCount(item: ItemRecord, resource: string, selections: Readonly<Record<string, SelectionInfo>>): number {
  const features = maps(item[tag("traits")]).filter((trait) => {
    const cost = featureCost(trait);
    return cost.kind === "resource" && cost.resource === resource;
  }).length;
  const given = new Set(itemSelections(item));
  const picks = pickEntries(item)
    .filter((e) => untag(e[tag("resource")]) === resource && given.has(selectionOf(e)))
    .reduce((n, e) => n + (selections[selectionOf(e)]?.options.length ?? 0), 0);
  return features + picks;
}

/** "3 options", "1 option", "No options". */
export const optionCountText = (n: number) => (n === 0 ? "No options" : `${n} ${n === 1 ? "option" : "options"}`);

/** The item with each cost that names the resource `from` naming `to`: of its features and of the picks of its selections. */
export const withResourceKey = (item: ItemRecord, from: string, to: string): ItemRecord =>
  from === to ? item : withResourceRefs(item, from, (ref) => ({ ...ref, [tag("resource")]: tag(to) }));

/** The class of the features of the form: the class key, and the subclass key in a subclass form. */
export interface CostSource {
  classKey: string;
  subclass?: string;
}

/** The example options of the preview of a resource: the sheet features, and the options of the pack reader's shape for them. */
export interface ResourceExamples {
  features: SheetFeature[];
  options: PackOption[];
}

/** No example option. */
export const NO_EXAMPLES: ResourceExamples = { features: [], options: [] };

/** The number of picks of a selection that the preview of a resource shows. */
const EXAMPLE_PICKS = 3;

/**
 * The example options of the preview of the resource `resource` of the class (homebrew-forms.md, "The preview of a
 * resource" and "The Cost control"): three picks of each selection whose pick costs name it, and each feature of the
 * item with a cost that names it, as the uses preview shows it at the numbers. The preview of a feature card gives an
 * item with that feature only. The costs come from the parse functions of the pack reader (readPickCosts and
 * readFeatureCost), as on the sheet, so that the preview shows what the form stores. Each feature is an example of
 * its own, by its place in the item, also a feature with no name or with the name of another feature.
 */
export function resourceExamples(
  item: ItemRecord,
  resource: string,
  { classKey, subclass }: CostSource,
  selections: Readonly<Record<string, SelectionInfo>>,
  numbers: AmountNumbers,
): ResourceExamples {
  const source: FeatureSource = { kind: "class", key: classKey, ...(subclass === undefined ? {} : { subclass }) };
  const features: SheetFeature[] = [];
  const options: PackOption[] = [];
  const given = itemSelections(item);
  for (const entry of pickEntries(item)) {
    const read = readPickCosts(entry);
    const selection = read && selections[read.option.selection];
    if (!read || read.resource !== resource || !selection || !given.includes(read.option.selection)) continue;
    options.push({ class: classKey, ...read });
    for (const pick of selection.options.slice(0, EXAMPLE_PICKS))
      features.push({
        id: featureId(source, pick.name),
        source,
        level: null,
        type: "none",
        group: pickGroup(classKey, { key: read.option.selection, name: selection.name, option: nameToKw(pick.name) }),
        name: pick.name,
        text: pick.text,
      });
  }
  maps(item[tag("traits")]).forEach((trait, i) => {
    const cost = readFeatureCost(trait);
    if (!cost || "slot" in cost || cost.resource !== resource) return;
    const { feature } = previewFeature(trait, numbers);
    const level = typeof trait[tag("level")] === "number" ? (trait[tag("level")] as number) : null;
    // The place in the item makes the id of each example its own: two features with one name are two examples.
    features.push({ ...feature, id: `${featureId(source, feature.name)}#${i}`, source, level });
    options.push({ class: classKey, resource, option: { feature: { source, name: feature.name }, ...(cost.cost ? { cost: cost.cost } : {}) } });
  });
  return { features, options };
}
