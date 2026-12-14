// The SRD resource data of the app (features-and-traits.md, "The SRD resources"; ORC-466, ORC-468): the levels of the
// SRD selections, the seven SRD resources, and the features with a slot cost. The file holds names and numbers only:
// an SRD resource takes its name and its text from the engine feature that it replaces. resources.ts reads it.
import type { FeatureCost, FeatureSource } from "../engine/feature-identity.ts";
import type { Scaling } from "./amount.ts";
import data from "./srd-resources.json";

/** The class level at which a selection of an SRD class or subclass gives its picks. The keys are those of the engine. */
export interface SelectionLevel {
  /** The class key, for example "ranger". */
  class: string;
  /** The subclass key, for a selection of a subclass, for example "hunter". */
  subclass?: string;
  /** The selection key, for example "fighting-style". */
  selection: string;
  level: number;
}

/** A feature of the engine, by its Feature source and its engine name, for example "Channel Divinity: Turn Undead". */
export interface FeatureRef {
  source: FeatureSource;
  name: string;
}

/** The name of one unit and of more than one. With no unit name, the unit is "use" and "uses". */
export interface ResourceUnit {
  one: string;
  many: string;
}

/**
 * A resource (features-and-traits.md, "The parts of a resource"): the parts that a pack resource and an SRD resource
 * share. A pack resource (PackResourceRecord in pack-resources.ts, ORC-476) adds its own name and text; an SRD
 * resource adds the feature that it replaces and its options.
 */
export interface ResourceRecord extends Scaling {
  /** Unique in its class, for example "ki". The key does not change when the name changes. */
  key: string;
  /** The class key, for example "monk". The level of this class is the level of the resource. */
  class: string;
  /** The class level that gives the resource. */
  level: number;
  unit?: ResourceUnit;
}

/** A feature that a resource lists, and its cost. An option with no cost spends nothing. */
export interface FeatureOption {
  feature: FeatureRef;
  cost?: FeatureCost;
}

/** All the picks of one selection of the class of the resource, with a cost for each pick by its engine name. A pick with no cost spends nothing. */
export interface SelectionOption {
  /** The selection key, for example "metamagic". */
  selection: string;
  costs: Record<string, FeatureCost>;
  /** The cost of each pick that `costs` does not name. A pack gives it (pack-resources.ts); the SRD data names each pick. */
  cost?: FeatureCost;
}

export type ResourceOption = FeatureOption | SelectionOption;

/** An SRD resource: a resource that replaces an engine feature and takes its name and text from it. */
export interface SrdResourceRecord extends ResourceRecord {
  /** The engine feature that the resource replaces. The resource shows only when the character has it. */
  replaces: FeatureRef;
  /** The features and the selections that the resource lists, in the order of the resource. */
  options: ResourceOption[];
  /** The key of a shared count: the resources with the same key have one count (features-and-traits.md, "The shared count"). */
  shared?: string;
}

/** The SRD resource data file. */
export interface SrdResources {
  selectionLevels: SelectionLevel[];
  resources: SrdResourceRecord[];
  /** The features with a slot cost. A slot cost belongs to no resource. */
  slotCosts: FeatureRef[];
}

// The JSON import widens each string union to string; the resources test checks each record against the engine.
export const SRD_RESOURCES = data as SrdResources;

/**
 * The level of the picks of a selection in the SRD data, or undefined when the data has no level for it. A selection
 * of a subclass matches only that subclass.
 */
export function selectionLevel(classKey: string, selectionKey: string, subclass?: string): number | undefined {
  return SRD_RESOURCES.selectionLevels.find(
    (s) => s.class === classKey && s.selection === selectionKey && (s.subclass === undefined || s.subclass === subclass),
  )?.level;
}
