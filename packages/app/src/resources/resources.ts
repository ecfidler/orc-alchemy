// The shape of the resources of a sheet (features-and-traits.md, "Resources" and "Groups"; ORC-468). sheet-resources.ts
// makes them from the resources of the 2014 engine, for the sheet and for the previews of the homebrew forms.
import type { ResourceUnit2014 } from "../engine/engine-2014.ts";
import type { SheetFeatureGroup, SheetFeatureType } from "../engine/feature-identity.ts";
import type { Sheet } from "../engine/sheet.ts";
import type { RestRule, Unlimited } from "./amount.ts";

/** The name of one unit and of more than one. With no unit name, the unit is "use" and "uses". */
export type ResourceUnit = ResourceUnit2014;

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
  /** The name, the text and the type of the feature that the resource replaces; of a pack resource, its own name and text, and the type "none". */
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
