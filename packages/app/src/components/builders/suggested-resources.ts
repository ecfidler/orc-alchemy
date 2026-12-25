// The suggested resources and options of one class or subclass item (ORC-479; docs/design/homebrew-forms.md, "Rules
// for a resource and an option"; features-and-traits.md, "A resource in a pack" and "An option and its cost"). The
// rules read the :traits of the item and the picks of its selections together. A feature whose text reads as a pool
// gives a resource (suggested-pool.ts). A cost sentence, a name prefix and "use your <resource>" give an option. The
// result is data in the shape of the stored keys: toResourceRecord makes the resource record, an option has the value
// of the Cost control (withFeatureCost), and a selection has the value of the cost block (withPickCost). The forms,
// the Review uses page and the import log show and write them (ORC-480). This module reads only text.

import { tag, untag } from "@orc-alchemy/engine/2014/stored";
import { maps } from "../../engine/content.ts";
import type { StoredMap } from "../../engine/engine-2014.ts";
import type { LevelStep, ResourceAmount, Rest } from "../../resources/amount.ts";
import { srdClassResources } from "../../resources/pack-resources.ts";
import { writeAmount, writeSteps } from "../../resources/pack-writer.ts";
import type { ResourceUnit } from "../../resources/resources.ts";
import { type CostAmount, type FeatureCostValue, featureCost, itemSelections, type PickCostValue, pickCost, type SelectionInfo } from "./cost-form.ts";
import type { ItemRecord } from "./fields.tsx";
import { newResource, resourceKey, storedResources, unitNames, withFirstRest, withUnit } from "./resource-form.ts";
import { type CountChange, readCountChange, readDieChange, readPool, sortSteps, withCountChanges } from "./suggested-pool.ts";
import type { SuggestedUses } from "./suggested-uses.ts";
import { each, literal, matchOf, NUMBER, numberOf, type ReadText, readText, type TextMatch } from "./suggestion-text.ts";
import { suggestedFrequency, usesKind } from "./uses.ts";
import type { FeatureUsesValue } from "./uses-amount.ts";

type Rec = StoredMap;

/** A feature of the item whose text reads as a pool: the resource that "Use this" makes from it. */
export interface ResourceSuggestion {
  /** The index of the feature in :traits. The feature leaves the Features list when the user takes the resource. */
  feature: number;
  /** A new key, unique in the class. */
  key: string;
  /** The name, the text and the level of the feature. */
  name: string;
  text: string;
  level: number;
  unit: ResourceUnit;
  /** The count, or undefined when the rules cannot read it: the resource then has 1 use, as a new resource. */
  amount?: ResourceAmount;
  die?: LevelStep<number>[];
  /** The rest of the first rest rule, or undefined when the rules cannot read it: the resource then has a long rest. */
  rest?: Rest;
  /** True when the feature has a stored plain use: the resource replaces it. */
  replacesUses: boolean;
  /** The sentence of the pool. */
  match: TextMatch;
  /** The changes of the die or of the count in the other features of the item: "your <unit> become d10s", "you gain one more <unit>". */
  changes: { feature: number; match: TextMatch }[];
}

/** How the text gives an option: a cost sentence, a name that starts with "<resource>:", or "use your <resource>". */
export type OptionRule = "cost" | "prefix" | "use";

/** A feature of the item that is an option of a resource, or that has a slot cost. */
export interface OptionSuggestion {
  /** The index of the feature in :traits. */
  feature: number;
  name: string;
  /** The value of the Cost control: a resource with an amount, or a spell slot. */
  cost: Exclude<FeatureCostValue, { kind: "none" }>;
  rule: OptionRule;
  /** The cost sentence. A name prefix has no match: the name gives it. */
  match?: TextMatch;
}

/** The cost of the picks of one selection, when the text of each pick gives a cost of one resource. */
export interface SelectionSuggestion {
  /** The selection key. */
  selection: string;
  name: string;
  /** The value of the cost block: the amount of most picks, and each other pick with its own amount. */
  cost: PickCostValue;
  /** True when all the picks give the same cost: the Review uses page shows one row. */
  same: boolean;
  /** Each pick, with its amount and its cost sentence. */
  picks: { name: string; amount: CostAmount; match: TextMatch }[];
}

export interface ItemSuggestions {
  resources: ResourceSuggestion[];
  options: OptionSuggestion[];
  selections: SelectionSuggestion[];
}

/** A resource that a cost can name: its key, its name and its unit. */
export interface KnownResource {
  key: string;
  name: string;
  unit?: ResourceUnit;
}

export interface ItemContext {
  /** The class key: of the class item, or the class of the subclass item. */
  classKey: string;
  /** The resources of the class in other pack items: the class item for a subclass, and the other subclasses. */
  classResources?: readonly KnownResource[];
  /** The selections of the loaded packs (packSelections). */
  selections?: Readonly<Record<string, SelectionInfo>>;
}

/** The SRD resources that a cost can name (homebrew-forms.md): ki point, sorcery point, Bardic Inspiration, Channel Divinity and Wild Shape. Rage is not one. */
const SRD_COST_KEYS = ["ki", "sorcery-points", "bardic-inspiration", "channel-divinity", "wild-shape"];

/** The SRD resources of the class that a cost can name. */
const srdResources = (classKey: string): KnownResource[] =>
  srdClassResources(classKey)
    .filter((r) => SRD_COST_KEYS.includes(r.key))
    .map((r) => ({ key: r.key, name: r.name, ...(r.unit ? { unit: r.unit } : {}) }));

/** The resources that the item stores. */
const ownResources = (item: ItemRecord): KnownResource[] =>
  storedResources(item).flatMap((r) => {
    const key = untag(r[tag("key")]);
    const { one, many } = unitNames(r);
    return key === "" ? [] : [{ key, name: String(r[tag("name")] ?? ""), ...(one || many ? { unit: { one, many } } : {}) }];
  });

/** The words of a resource in a cost: its unit names and its name. */
const unitWords = (r: KnownResource) =>
  [r.unit?.many, r.unit?.one, r.name]
    .filter((w): w is string => w !== undefined && w.trim() !== "")
    .map(literal)
    .join("|");

/** The amount of a cost: "up to n", "one or more", or a number. */
const AMOUNT = String.raw`(up\s+to\s+${NUMBER}|(?:one|1)\s+or\s+more|${NUMBER})`;
/** The verb of a cost. "Without expending" and "including expending" are not a cost. */
const SPEND = String.raw`(?<!(?:without|including)\s+)\b(?:spend|expend)(?:s|ing)?`;

const amountOf = (words: string): CostAmount => (/^(?:up|one\s|1\s)/.test(words) ? "choice" : numberOf(words));

/** The first cost sentence of the text: a spell slot, or a number of the unit of a known resource. */
function readCost(t: ReadText, resources: readonly KnownResource[]): { cost: OptionSuggestion["cost"]; match: TextMatch } | null {
  const found: { cost: OptionSuggestion["cost"]; start: number; end: number }[] = [];
  for (const { span } of each(t.lower, String.raw`${SPEND}\s+(?:a|an|one)\s+(?:\d+(?:st|nd|rd|th)[\s-]+level\s+)?spell\s+slot\b`))
    found.push({ cost: { kind: "slot" }, ...span });
  for (const r of resources) {
    const words = unitWords(r);
    if (words === "") continue;
    const pattern = String.raw`${SPEND}\s+${AMOUNT}\s+(?:of\s+)?(?:your\s+|the\s+)?(?:uses?\s+of\s+)?(?:your\s+)?(?:${words})\b`;
    for (const { m, span } of each(t.lower, pattern)) found.push({ cost: { kind: "resource", resource: r.key, amount: amountOf(m[1]) }, ...span });
  }
  const first = found.sort((a, b) => a.start - b.start)[0];
  return first ? { cost: first.cost, match: matchOf(t.text, t.sentenceSpans, first) } : null;
}

/** "use your <resource>", with "feature" after the name or not. "When you use your <resource>" and "whenever you use …" are not a cost. */
function readUseYour(t: ReadText, resources: readonly KnownResource[]): { resource: string; match: TextMatch } | null {
  const found = resources
    .flatMap((r) =>
      r.name.trim() === ""
        ? []
        : each(t.lower, String.raw`(?<!(?:when|whenever)\s+you\s+)\buse\s+your\s+${literal(r.name)}(?:\s+feature)?\b`).map(({ span }) => ({
            key: r.key,
            span,
          })),
    )
    .sort((a, b) => a.span.start - b.span.start)[0];
  return found ? { resource: found.key, match: matchOf(t.text, t.sentenceSpans, found.span) } : null;
}

/** The option of one feature: a name prefix, else a cost sentence, else "use your <resource>". */
function readOption(name: string, t: ReadText, resources: readonly KnownResource[]): Omit<OptionSuggestion, "feature" | "name"> | null {
  const prefix = resources.find((r) => r.name.trim() !== "" && name.toLowerCase().startsWith(`${r.name.trim().toLowerCase()}:`));
  if (prefix) return { cost: { kind: "resource", resource: prefix.key, amount: 1 }, rule: "prefix" };
  const cost = readCost(t, resources);
  if (cost) return { ...cost, rule: "cost" };
  const use = readUseYour(t, resources);
  return use ? { cost: { kind: "resource", resource: use.resource, amount: 1 }, rule: "use", match: use.match } : null;
}

const levelOf = (trait: Rec) => (typeof trait[tag("level")] === "number" ? (trait[tag("level")] as number) : 1);
const sameUnit = (a: ResourceUnit | undefined, b: ResourceUnit) => a !== undefined && a.one.toLowerCase() === b.one.toLowerCase();

/** The cost of the picks of a selection, when each pick gives a cost of one resource. */
function readSelection(key: string, info: SelectionInfo, resources: readonly KnownResource[]): SelectionSuggestion | null {
  const picks: SelectionSuggestion["picks"] = [];
  let resource: string | undefined;
  for (const option of info.options) {
    const read = readCost(readText(option.text), resources);
    if (read?.cost.kind !== "resource" || (resource !== undefined && read.cost.resource !== resource)) return null;
    resource = read.cost.resource;
    picks.push({ name: option.name, amount: read.cost.amount, match: read.match });
  }
  if (resource === undefined) return null;
  const counts = new Map<CostAmount, number>();
  for (const p of picks) counts.set(p.amount, (counts.get(p.amount) ?? 0) + 1);
  const amount = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  const own: PickCostValue["picks"] = {};
  for (const p of picks) if (p.amount !== amount && p.amount !== "free") own[p.name] = p.amount;
  return { selection: key, name: info.name, cost: { resource, amount, picks: own }, same: counts.size === 1, picks };
}

/**
 * The suggested resources and options of one class or subclass item: a resource for each feature that reads as a
 * pool, an option for each feature with a cost, and the cost of the picks of each selection. A feature with a stored
 * plain use gets only a resource; a feature with a stored cost gets no option; a selection with stored pick costs gets
 * no suggestion. A pool whose unit or name a known resource has is not a new resource.
 */
export function suggestItemResources(item: ItemRecord, { classKey, classResources = [], selections = {} }: ItemContext): ItemSuggestions {
  const traits = maps(item[tag("traits")]);
  const texts = traits.map((trait) => readText(typeof trait[tag("description")] === "string" ? (trait[tag("description")] as string) : ""));
  const known = [...ownResources(item), ...classResources, ...srdResources(classKey)];
  const taken = known.map((r) => r.key);
  const resources: ResourceSuggestion[] = [];
  traits.forEach((trait, i) => {
    const pool = readPool(texts[i], levelOf(trait));
    const name = String(trait[tag("name")] ?? "").trim();
    if (!pool || known.some((r) => sameUnit(r.unit, pool.unit) || (name !== "" && r.name.toLowerCase() === name.toLowerCase()))) return;
    // A later feature with the unit of a pool before it, "you have 6 <unit>", is a change of the count of that pool.
    if (resources.some((r) => sameUnit(r.unit, pool.unit))) return;
    const key = resourceKey(name || pool.unit.many, taken);
    taken.push(key);
    const { match, ...parts } = pool;
    resources.push({
      feature: i,
      key,
      name,
      text: texts[i].text,
      level: levelOf(trait),
      ...parts,
      replacesUses: usesKind(trait[tag("frequency")]) !== "none",
      match,
      changes: [],
    });
  });
  for (const r of resources) {
    const counts: { from: number; change: CountChange; feature: number }[] = [];
    traits.forEach((trait, i) => {
      if (i === r.feature) return;
      const die = readDieChange(texts[i], r.unit);
      if (die) r.die = sortSteps([...(r.die ?? []), { from: levelOf(trait), value: die.die }]);
      const count = readCountChange(texts[i], r.unit);
      if (count) counts.push({ from: count.level ?? levelOf(trait), change: count, feature: i });
      const match = die?.match ?? count?.match;
      if (match) r.changes.push({ feature: i, match });
    });
    const amount = withCountChanges(r.amount, r.level, counts);
    if (amount) r.amount = amount;
    // A count change that the rules do not use (no count to change, or not after the level of the pool) is not a change.
    const unused = new Set(counts.filter((c) => !amount || c.from <= r.level).map((c) => c.feature));
    r.changes = r.changes.filter((c) => !unused.has(c.feature) || readDieChange(texts[c.feature], r.unit));
  }

  const costResources = [...known, ...resources.map((r) => ({ key: r.key, name: r.name, unit: r.unit }))];
  const pools = new Set(resources.map((r) => r.feature));
  const options: OptionSuggestion[] = [];
  traits.forEach((trait, i) => {
    if (pools.has(i) || usesKind(trait[tag("frequency")]) !== "none" || featureCost(trait).kind !== "none") return;
    const name = String(trait[tag("name")] ?? "");
    const option = readOption(name, texts[i], costResources);
    if (option) options.push({ feature: i, name, ...option });
  });

  const selectionSuggestions = itemSelections(item).flatMap((key) => {
    const info = selections[key];
    if (!info || info.options.length === 0 || pickCost(item, key)) return [];
    return readSelection(key, info, costResources) ?? [];
  });
  return { resources, options, selections: selectionSuggestions };
}

/** The resource record that the suggestion makes, as the resource card stores it: newResource, then the name, the text, the unit names, the amount, the die and the first rest. */
export function toResourceRecord(s: ResourceSuggestion): Rec {
  let record: Rec = { ...newResource(s.key, s.level), [tag("name")]: s.name, [tag("description")]: s.text };
  record = withUnit(record, s.unit.one, s.unit.many);
  if (s.amount) record[tag("amount")] = writeAmount(s.amount);
  if (s.die) record[tag("die")] = writeSteps(s.die);
  return s.rest ? withFirstRest(record, s.rest) : record;
}

/** The uses that suggested uses store: the frequency, and for a count by level the table as the app amount (withTable). */
export function suggestedUsesValue(uses: SuggestedUses): FeatureUsesValue {
  return { frequency: suggestedFrequency(uses), amount: uses.steps ? writeAmount({ kind: "table", steps: uses.steps }) : undefined };
}
