// The resources of a built character (features-and-traits.md, "Resources", "Groups" and "A resource or an option that
// is not there"; ORC-468). characterResources reads the sheet features of toSheet and the SRD resource data. It gives
// each resource with its count, and the sheet features with the group and the cost of each option. The sheet uses it
// from ORC-469; pack resources come with ORC-476.
import type { FeatureCost, FeatureSource, SheetFeatureGroup, SheetFeatureType } from "../engine/feature-identity.ts";
import type { Ability, Sheet, SheetFeature } from "../engine/sheet.ts";
import { allFeatures } from "../engine/sheet-features.ts";
import { type AmountNumbers, type RestRule, scaleResource, UNLIMITED, type Unlimited } from "./amount.ts";
import { type FeatureRef, type ResourceOption, type ResourceUnit, SRD_RESOURCES, type SrdResourceRecord } from "./srd-resources.ts";

/** The unit of a resource with no unit name. */
export const DEFAULT_RESOURCE_UNIT: ResourceUnit = { one: "use", many: "uses" };

/**
 * The count of one or more resources. A resource has its own count, with the id of the resource. Resources with a
 * shared count have one count: its id is `shared/<key>`, and its amount is the larger amount of the resources.
 */
export interface ResourceCount {
  /** The id of the spent count (features-and-traits.md, "The record"): the resource id, or `shared/<key>`. */
  id: string;
  amount: number | Unlimited;
  /** The key of the shared count, for example "channel-divinity". */
  shared?: string;
  /** The ids of the resources that spend from the count. */
  resources: string[];
}

/** A resource of the character. */
export interface CharacterResource {
  /** `resource/<class key>/<resource key>`: the id of the resource and of its group. */
  id: string;
  key: string;
  classKey: string;
  /** The resource group of its options. */
  group: SheetFeatureGroup;
  /** The name, the text and the type of the engine feature that the resource replaces. */
  name: string;
  text: string;
  type: SheetFeatureType;
  /** The id of the engine feature that the resource replaces. The sheet does not show that feature as an entry. */
  replaces: string;
  /** The level of the class of the resource. */
  level: number;
  unit: ResourceUnit;
  /** The count that the resource spends from. Resources with a shared count hold the same count. */
  count: ResourceCount;
  /** The rest rules in effect at the level. */
  rest: RestRule[];
  /** The die size, for example 8 for a d8. */
  die?: number;
  facts: { label: string; value: string }[];
  /** The ids of the features of the character that are options of the resource, in the order of the resource. */
  options: string[];
}

/** The resources of a character, and its sheet features with the group and the cost of each option. */
export interface CharacterResources {
  resources: CharacterResource[];
  /** Each count once. */
  counts: ResourceCount[];
  /**
   * The sheet features: an option of a resource has the resource group and its cost, a pick that a resource lists
   * has no pick group, and a feature with a slot cost has the cost "slot". Each other feature does not change, also
   * an option whose resource the character does not have. The features that the resources replace stay in the lists.
   */
  features: Sheet["features"];
  /** The ids of the engine features that the resources replace. */
  replaced: string[];
}

/** The parts of the sheet that the resources read. */
export type ResourceSheet = Pick<Sheet, "features" | "classes" | "abilities" | "proficiencyBonus">;

/** The SRD data that the resources read. A test can give its own records. */
export interface ResourceData {
  resources: readonly SrdResourceRecord[];
  slotCosts: readonly FeatureRef[];
}

const sameSource = (a: FeatureSource, b: FeatureSource) =>
  a.kind === b.kind &&
  (a.kind === "class" ? b.kind === "class" && a.key === b.key && a.subclass === b.subclass : a.kind !== "feat" || (b.kind === "feat" && a.key === b.key));

/** Whether a sheet feature is the engine feature that a reference names. */
export const isFeature = (feature: SheetFeature, ref: FeatureRef) => feature.name === ref.name && sameSource(feature.source, ref.source);

/** The larger of two amounts. Unlimited is larger than each number. */
const larger = (a: number | Unlimited, b: number | Unlimited) => (a === UNLIMITED || b === UNLIMITED ? UNLIMITED : Math.max(a, b));

/** The features of an option of a resource of a class, with the cost of each. */
function optionFeatures(option: ResourceOption, classKey: string, features: readonly SheetFeature[]): [SheetFeature, FeatureCost | undefined][] {
  if ("feature" in option) return features.filter((f) => isFeature(f, option.feature)).map((f) => [f, option.cost]);
  return features
    .filter((f) => f.source.kind === "class" && f.source.key === classKey && f.group?.kind === "pick" && f.group.key === option.selection)
    .map((f) => [f, option.costs[f.name]]);
}

/** What changes on a sheet feature: its group, and its cost. */
type Patch = { group?: SheetFeatureGroup; cost?: FeatureCost };

function patched(feature: SheetFeature, patch: Patch | undefined): SheetFeature {
  if (!patch) return feature;
  const { group: _group, cost: _cost, ...rest } = feature;
  const group = "group" in patch ? patch.group : feature.group;
  const cost = "cost" in patch ? patch.cost : feature.cost;
  return { ...rest, ...(group ? { group } : {}), ...(cost ? { cost } : {}) };
}

/**
 * The resources of a built character (features-and-traits.md, "The SRD resources"). A resource shows when the
 * character has the engine feature that its record names and its class has the level of the resource. It shows only
 * the options that the character has. The amount, the die, the facts and the rest rules come from the class level,
 * the ability modifiers and the proficiency bonus of the sheet (amount.ts).
 */
export function characterResources(sheet: ResourceSheet, data: ResourceData = SRD_RESOURCES): CharacterResources {
  const { actions, bonusActions, reactions, traits } = sheet.features;
  const all = allFeatures(sheet.features);
  const modifier = (ability: Ability) => sheet.abilities.find((a) => a.ability === ability)?.modifier ?? 0;
  const patches = new Map<SheetFeature, Patch>();
  const counts = new Map<string, ResourceCount>();
  const resources: CharacterResource[] = [];
  for (const record of data.resources) {
    const level = sheet.classes.find((c) => c.key === record.class)?.level ?? 0;
    const replaced = all.find((f) => isFeature(f, record.replaces));
    if (!replaced || level < record.level) continue;
    const numbers: AmountNumbers = { level, proficiencyBonus: sheet.proficiencyBonus, abilityModifier: modifier };
    const { amount, ...scaled } = scaleResource(record, numbers);
    const id = `resource/${record.class}/${record.key}`;
    const countId = record.shared === undefined ? id : `shared/${record.shared}`;
    const count = counts.get(countId) ?? { id: countId, amount, ...(record.shared === undefined ? {} : { shared: record.shared }), resources: [] };
    count.amount = larger(count.amount, amount);
    count.resources.push(id);
    counts.set(countId, count);
    const group: SheetFeatureGroup = { kind: "resource", id, key: record.key, name: replaced.name };
    const options = record.options.flatMap((option) => optionFeatures(option, record.class, all));
    for (const [feature, cost] of options) patches.set(feature, { group, cost });
    resources.push({
      id,
      key: record.key,
      classKey: record.class,
      group,
      name: replaced.name,
      text: replaced.text,
      type: replaced.type,
      replaces: replaced.id,
      level,
      unit: record.unit ?? DEFAULT_RESOURCE_UNIT,
      count,
      ...scaled,
      options: [...new Set(options.map(([feature]) => feature.id))],
    });
  }
  for (const ref of data.slotCosts) for (const feature of all.filter((f) => isFeature(f, ref))) patches.set(feature, { cost: { kind: "slot" } });
  const list = (features: SheetFeature[]) => features.map((feature) => patched(feature, patches.get(feature)));
  return {
    resources,
    counts: [...counts.values()],
    features: { actions: list(actions), bonusActions: list(bonusActions), reactions: list(reactions), traits: list(traits) },
    replaced: resources.map((r) => r.replaces),
  };
}
