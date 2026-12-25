// The reader of the resource keys of a pack for the homebrew forms (features-and-traits.md, "A resource in a pack" and
// "The new amounts of a plain use"; ORC-476). A pack stores its resources, the costs of its features, the costs of the
// picks of a selection and the app amount of a plain use under four keys of the namespace orc-alchemy.content
// (pack-keys.ts). The 2014 engine reads the resources and the amounts, as it does for the sheet; a value that is not
// valid is left out. The costs are read here as the controls of the forms show them.

import { disabledInFile, isStoredMap, itemsAt, tag, untag } from "@orc-alchemy/engine/2014/stored";
import { maps } from "../engine/content.ts";
import type { ClassResourceSpec2014 } from "../engine/engine-2014.ts";
import { engine2014, type StoredMap } from "../engine/engine-2014.ts";
import type { FeatureCost } from "../engine/feature-identity.ts";
import type { ResourceAmount } from "./amount.ts";
import { COST_KEY, RESOURCES_KEY } from "./pack-keys.ts";

/** A resource of a class or a subclass, with its class. */
export interface PackResourceRecord extends ClassResourceSpec2014 {
  /** The class key, for example "monk". The level of this class is the level of the resource. */
  class: string;
  /** The subclass key, for a resource of a subclass: it shows only when the character has that subclass. */
  subclass?: string;
}

/** All the picks of one selection of the class of a resource, with a cost for each pick by its name. A pick with no cost spends nothing. */
export interface SelectionOption {
  /** The selection key, for example "metamagic". */
  selection: string;
  costs: Record<string, FeatureCost>;
  /** The cost of each pick that `costs` does not name. */
  cost?: FeatureCost;
}

type Rec = StoredMap;

const at = (map: Rec, name: string) => map[tag(name)];
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
const text = (value: unknown) => (typeof value === "string" ? value : undefined);
/** A keyword value as its name, or undefined for a value that is not a keyword or a string. */
const keyword = (value: unknown) => (typeof value === "string" && value !== "" ? untag(value) : undefined);

/** An amount map: `{:kind :number :value n}`, `:ability`, `:level`, `:proficiency` (each with `:plus` and `:min`), or `{:kind :table :steps [...]}`. */
export const readAmount = (value: unknown): ResourceAmount | undefined => (isStoredMap(value) ? engine2014().readAppAmount(value) : undefined);

/** The resources of a stored class or subclass item. */
function readResources(item: Rec, classKey: string, subclass: string | undefined): PackResourceRecord[] {
  const own = item[RESOURCES_KEY];
  // Most items have no resource, and the engine reads each part of the item.
  if (maps(own).length === 0) return [];
  const { resources = [] } = engine2014().readStoredFeatures({ [RESOURCES_KEY]: own } as StoredMap);
  return resources.map((resource) => ({ ...resource, class: classKey, ...(subclass === undefined ? {} : { subclass }) }));
}

/** A stored resource of a class or a subclass, or undefined when it has no key, no level from 1 to 20 or no valid amount. */
export const readResource = (value: Rec, classKey: string, subclass: string | undefined): PackResourceRecord | undefined =>
  readResources({ [RESOURCES_KEY]: [value] }, classKey, subclass)[0];

/** The cost of an amount value: a number, `:choice` for a number that the player chooses, or none. */
function costOf(value: unknown): FeatureCost | undefined {
  if (keyword(value) === "choice") return { kind: "chosen" };
  const n = num(value);
  return n === undefined ? undefined : { kind: "fixed", amount: n };
}

/** The cost of a feature: a spell slot, or a resource key with the cost of each use (none for no cost). */
export type StoredCost = { slot: true } | { resource: string; cost?: FeatureCost };

/** The cost map of a stored feature, or undefined with no cost map, or a map with no slot and no resource key. */
export function readFeatureCost(trait: Rec): StoredCost | undefined {
  const cost = trait[COST_KEY];
  if (!isStoredMap(cost)) return undefined;
  if (at(cost, "slot") === true) return { slot: true };
  const resource = keyword(at(cost, "resource"));
  const amount = costOf(at(cost, "amount"));
  return resource === undefined ? undefined : { resource, ...(amount ? { cost: amount } : {}) };
}

/** The packs of the loaded packs (a map of pack name to plugin), without a pack that the old app's flag turns off. */
export const enabledPlugins = (homebrew: unknown): Rec[] =>
  isStoredMap(homebrew) ? Object.values(homebrew).filter((p): p is Rec => isStoredMap(p) && !disabledInFile(p)) : [];

/** The items of one content type of a pack, without the items that the old app's flag turns off. */
export const itemsOf = (plugin: Rec, type: string): Rec[] =>
  Object.values(itemsAt(plugin, tag(type)) ?? {}).filter((item): item is Rec => isStoredMap(item) && !disabledInFile(item));

/** A pick-costs map: its resource key, and the picks of its selection with their costs. Undefined with no selection key or no resource key. */
export function readPickCosts(entry: Rec): { resource: string; option: SelectionOption } | undefined {
  const selection = keyword(at(entry, "selection"));
  const resource = keyword(at(entry, "resource"));
  if (selection === undefined || resource === undefined) return undefined;
  const all = costOf(at(entry, "amount"));
  const costs: Record<string, FeatureCost> = {};
  for (const pick of maps(at(entry, "picks"))) {
    const name = text(at(pick, "name"));
    const cost = costOf(at(pick, "amount"));
    if (name !== undefined && cost !== undefined) costs[name] = cost;
  }
  return { resource, option: { selection, costs, ...(all ? { cost: all } : {}) } };
}

/** The resources of the classes and the subclasses of the loaded packs (a map of pack name to plugin, Transit-JSON). A pack that the old app's flag turns off is left out. */
export function readPackResources(homebrew: unknown): PackResourceRecord[] {
  return enabledPlugins(homebrew).flatMap((plugin) => [
    ...itemsOf(plugin, "orcpub.dnd.e5/classes").flatMap((item) => {
      const key = keyword(at(item, "key"));
      return key ? readResources(item, key, undefined) : [];
    }),
    ...itemsOf(plugin, "orcpub.dnd.e5/subclasses").flatMap((item) => {
      const key = keyword(at(item, "key"));
      const classKey = keyword(at(item, "class"));
      return key && classKey ? readResources(item, classKey, key) : [];
    }),
  ]);
}

/** The resources of the SRD class with the key, or none for a key that is not an SRD class. */
export const srdClassResources = (classKey: string): readonly ClassResourceSpec2014[] => engine2014().getRecord("classes", classKey)?.resources ?? [];
