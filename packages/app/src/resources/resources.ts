// The resources of a built character (features-and-traits.md, "Resources", "Groups" and "A resource or an option that
// is not there"; ORC-468). characterResources reads the sheet features of toSheet and the SRD resource data. It gives
// each resource with its count, and the sheet features with the group and the cost of each option. The sheet uses it
// from ORC-469; the resources and the options of the loaded packs (pack-resources.ts) go the same way from ORC-476.
import type { FeatureCost, FeatureSource, SheetFeatureGroup, SheetFeatureType } from "../engine/feature-identity.ts";
import type { Ability, Sheet, SheetFeature } from "../engine/sheet.ts";
import { allFeatures } from "../engine/sheet-features.ts";
import { type AmountNumbers, type RestRule, scaleResource, UNLIMITED, type Unlimited } from "./amount.ts";
import { NO_PACK_RESOURCES, type PackResources } from "./pack-resources.ts";
import { type FeatureRef, type ResourceOption, type ResourceRecord, type ResourceUnit, SRD_RESOURCES, type SrdResourceRecord } from "./srd-resources.ts";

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
  /** The name, the text and the type of the engine feature that the resource replaces; of a pack resource, its own name and text, and the type "none". */
  name: string;
  text: string;
  type: SheetFeatureType;
  /** The id of the engine feature that the resource replaces. The sheet does not show that feature as an entry. A pack resource replaces none. */
  replaces?: string;
  /** The class level that gives the resource, for the order of the entries: the level of the replaced engine feature, or the level of a pack record. */
  gained: number;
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
    .map((f) => [f, option.costs[f.name] ?? option.cost]);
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

/** The pack data that the resources read (pack-resources.ts), with the subclass key of each class of the character. */
export interface CharacterPack {
  data: PackResources;
  /** The subclass key of each class, by class key, as `built.levels` gives it. A pack resource of a subclass reads it. */
  subclasses: Readonly<Record<string, string | undefined>>;
}

const NO_PACK: CharacterPack = { data: NO_PACK_RESOURCES, subclasses: {} };

/** A resource that the character has before its level check: an SRD record with its engine feature, or a pack record. */
interface Found {
  record: ResourceRecord & { shared?: string };
  name: string;
  text: string;
  type: SheetFeatureType;
  replaces?: string;
  gained: number;
  options: readonly ResourceOption[];
}

/**
 * The resources of a built character (features-and-traits.md, "The SRD resources" and "A resource in a pack"). An SRD
 * resource shows when the character has the engine feature that its record names, a pack resource when the character
 * has its class, and its subclass for a resource of a subclass. Each shows only when its class has the level of the
 * resource, and only with the options that the character has. A pack option belongs to the resource of its class with
 * its resource key, also to an SRD resource. The amount, the die, the facts and the rest rules come from the class
 * level, the ability modifiers and the proficiency bonus of the sheet (amount.ts).
 */
export function characterResources(sheet: ResourceSheet, data: ResourceData = SRD_RESOURCES, pack: CharacterPack = NO_PACK): CharacterResources {
  const { actions, bonusActions, reactions, traits } = sheet.features;
  const all = allFeatures(sheet.features);
  const modifier = (ability: Ability) => sheet.abilities.find((a) => a.ability === ability)?.modifier ?? 0;
  const patches = new Map<SheetFeature, Patch>();
  const counts = new Map<string, ResourceCount>();
  const resources: CharacterResource[] = [];
  const found: Found[] = [];
  for (const record of data.resources) {
    const replaced = all.find((f) => isFeature(f, record.replaces));
    if (replaced)
      found.push({
        record,
        name: replaced.name,
        text: replaced.text,
        type: replaced.type,
        replaces: replaced.id,
        gained: replaced.level ?? 0,
        options: record.options,
      });
  }
  for (const record of pack.data.resources) {
    const known = found.some((f) => f.record.class === record.class && f.record.key === record.key);
    // A pack record shows only with its class, and its subclass for a record of a subclass.
    const hasClass = sheet.classes.some((c) => c.key === record.class);
    if (known || !hasClass || (record.subclass !== undefined && pack.subclasses[record.class] !== record.subclass)) continue;
    found.push({ record, name: record.name, text: record.text, type: "none", gained: record.level, options: [] });
  }
  for (const { record, options: own, ...shown } of found) {
    const level = sheet.classes.find((c) => c.key === record.class)?.level ?? 0;
    if (level < record.level) continue;
    const numbers: AmountNumbers = { level, proficiencyBonus: sheet.proficiencyBonus, abilityModifier: modifier };
    const { amount, ...scaled } = scaleResource(record, numbers);
    const id = `resource/${record.class}/${record.key}`;
    const countId = record.shared === undefined ? id : `shared/${record.shared}`;
    const count = counts.get(countId) ?? { id: countId, amount, ...(record.shared === undefined ? {} : { shared: record.shared }), resources: [] };
    count.amount = larger(count.amount, amount);
    count.resources.push(id);
    counts.set(countId, count);
    const group: SheetFeatureGroup = { kind: "resource", id, key: record.key, name: shown.name };
    const packOptions = pack.data.options.filter((o) => o.class === record.class && o.resource === record.key).map((o) => o.option);
    const options = [...own, ...packOptions].flatMap((option) => optionFeatures(option, record.class, all));
    for (const [feature, cost] of options) patches.set(feature, { group, cost });
    resources.push({
      id,
      key: record.key,
      classKey: record.class,
      group,
      ...shown,
      level,
      unit: record.unit ?? DEFAULT_RESOURCE_UNIT,
      count,
      ...scaled,
      options: [...new Set(options.map(([feature]) => feature.id))],
    });
  }
  for (const ref of [...data.slotCosts, ...pack.data.slotCosts])
    for (const feature of all.filter((f) => isFeature(f, ref))) patches.set(feature, { cost: { kind: "slot" } });
  const list = (features: SheetFeature[]) => features.map((feature) => patched(feature, patches.get(feature)));
  return {
    resources,
    counts: [...counts.values()],
    features: { actions: list(actions), bonusActions: list(bonusActions), reactions: list(reactions), traits: list(traits) },
    replaced: resources.flatMap((r) => (r.replaces === undefined ? [] : [r.replaces])),
  };
}
