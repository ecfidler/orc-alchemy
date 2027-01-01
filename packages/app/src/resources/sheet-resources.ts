// The resources on the sheet (features-and-traits.md, "The resource control" and "The All tab"; ORC-469). toSheet
// adds them to a 2014 sheet with the spent count of each count. The box of "Features & traits" shows each count in
// the section Resources, and each option of a resource with its cost button in the section of its type.
import type { Built2014, PlayState, Resource2014 } from "../engine/engine-2014.ts";
import type { FeatureCost } from "../engine/feature-identity.ts";
import type { Sheet, SheetFeature } from "../engine/sheet.ts";
import { DAWN } from "../engine/sheet-features.ts";
import { classKeyOf, featureTypeOf } from "../engine/sheet-features-2014.ts";
import type { SlotGroup } from "../engine/spells.ts";
import { type Circle, formsOfFeature, WILD_SHAPE_ID, wildShapeFacts } from "../forms/circle.ts";
import { DRUID } from "../forms/circle-limits.ts";
import { type Rest, type RestRule, UNLIMITED } from "./amount.ts";
import { type CharacterResource, type CharacterResources, DEFAULT_RESOURCE_UNIT, type ResourceCount, type ResourceUnit } from "./resources.ts";

/** The resources of a sheet, with the spent count of each count. */
export interface SheetResources extends CharacterResources {
  /** The spent units of each count, by the id of the count, from 0 to its amount. An Unlimited count has 0. */
  spent: Record<string, number>;
}

/** The parts of a character (character-2014.ts) that its resources come from. A preview of a homebrew form has these parts only. */
export interface ResourceCharacter {
  built: Pick<Built2014, "features" | "resources" | "classLevels">;
  play: Pick<PlayState, "spent">;
}

/** The class key and the resource key of `resource/<class key>/<resource key>`. */
const partsOf = (id: string) => id.split("/").slice(1) as [classKey: string, key: string];

/**
 * The resource of each class that spends from a count of the engine. The engine has one resource for a shared count, such
 * as Channel Divinity, with the features of each class.
 */
function classResources({ built, play }: ResourceCharacter, resource: Resource2014, circle: Circle | null): { resources: CharacterResource[]; spent: number } {
  const count: ResourceCount = {
    id: resource.id,
    amount: resource.max,
    ...(resource.sharedKey === undefined ? {} : { shared: resource.sharedKey }),
    resources: [...resource.memberIds],
  };
  const facts = resource.id === WILD_SHAPE_ID ? wildShapeFacts(resource.facts, built.classLevels.druid ?? 0, circle) : resource.facts;
  const resources = resource.memberIds.map((id): CharacterResource => {
    const [classKey, key] = partsOf(id);
    const replaces = resource.replaces.find((feature) => classKeyOf(feature) === classKey);
    const feature = built.features.find((f) => f.id === replaces);
    return {
      id,
      key,
      classKey,
      group: { kind: "resource", id, key, name: resource.name },
      name: resource.name,
      text: feature?.text ?? resource.text ?? "",
      type: featureTypeOf(feature),
      ...(replaces === undefined ? {} : { replaces }),
      gained: feature?.level ?? resource.gained ?? 0,
      level: built.classLevels[classKey] ?? 0,
      unit: resource.unit,
      count,
      rest: [...resource.rest],
      ...(resource.die === undefined ? {} : { die: resource.die }),
      facts: [...facts],
      options: resource.options.map(({ featureId }) => featureId).filter((option) => classKeyOf(option) === classKey),
    };
  });
  return { resources, spent: resource.max === UNLIMITED ? 0 : Math.min(resource.max, play.spent[resource.id] ?? 0) };
}

/** The forms that the cost button of a feature opens: those of a feature of the druid circle that spends Wild Shape. */
function formsOf({ name, source, group }: SheetFeature, level: number, circle: Circle | null): SheetFeature["forms"] | null {
  const isOfCircle = source.kind === "class" && source.key === DRUID && source.subclass !== undefined;
  return circle && isOfCircle && group?.id === WILD_SHAPE_ID ? formsOfFeature(circle, name, level) : null;
}

/** The features of a sheet, with the resource group and the cost of each option, and the forms of the options of a circle. A pick that a resource has is in the group of the resource. */
function withCosts(
  features: Sheet["features"],
  resources: readonly CharacterResource[],
  costs: ReadonlyMap<string, FeatureCost>,
  formsFor: (feature: SheetFeature) => SheetFeature["forms"] | null,
): Sheet["features"] {
  const groups = new Map(resources.flatMap(({ group, options }) => options.map((option) => [option, group] as const)));
  const patch = (feature: SheetFeature): SheetFeature => {
    const [group, cost] = [groups.get(feature.id) ?? feature.group, costs.get(feature.id)];
    const next = { ...feature, ...(group && { group }), ...(cost && { cost }) };
    const forms = cost ? formsFor(next) : null;
    return forms ? { ...next, forms } : next;
  };
  const { actions, bonusActions, reactions, traits } = features;
  return { actions: actions.map(patch), bonusActions: bonusActions.map(patch), reactions: reactions.map(patch), traits: traits.map(patch) };
}

/**
 * The resources of a 2014 character, and its sheet features (sheet-features-2014.ts) with the group and the cost of each
 * option. The Wild Shape limits of the druid circle (`circle`) change the fact "Max CR" and the cost buttons that open the
 * popup of the forms.
 */
export function sheetResources(character: ResourceCharacter, features: Sheet["features"], circle: Circle | null = null): SheetResources {
  const { built } = character;
  const entries = built.resources.map((resource) => ({ id: resource.id, ...classResources(character, resource, circle) }));
  const resources = entries.flatMap((entry) => entry.resources);
  const costs = new Map([
    ...built.features.flatMap(({ id, cost }) => (cost ? [[id, cost] as const] : [])),
    ...built.resources.flatMap(({ options }) => options.flatMap(({ featureId, cost }) => (cost ? [[featureId, cost] as const] : []))),
  ]);
  return {
    resources,
    counts: [...new Set(resources.map(({ count }) => count))],
    features: withCosts(features, resources, costs, (feature) => formsOf(feature, built.classLevels.druid ?? 0, circle)),
    replaced: built.resources.flatMap(({ replaces }) => replaces),
    spent: Object.fromEntries(entries.map(({ id, spent }) => [id, spent])),
  };
}

/** An entry of the section Resources: one count, with the resource of its first class. */
export interface ResourceEntry {
  /** The resource of the first class of the count in the order of the class tabs: it gives the name and the text. */
  resource: CharacterResource;
  count: ResourceCount;
  /** The spent units of the count, from 0 to its amount. */
  spent: number;
}

/** The order of the class tabs: the class levels, the highest first; for the same level, the order of the builder. */
export const classOrder = (sheet: Pick<Sheet, "classes">) =>
  sheet.classes
    .map((c, i) => ({ key: c.key, level: c.level, i }))
    .sort((a, b) => b.level - a.level || a.i - b.i)
    .map((c) => c.key);

/**
 * The entries of the section Resources (features-and-traits.md, "The All tab"): one for each count, also a shared
 * count. The order is the order of the class tabs, then the level that gives the resource, then the name.
 */
export function resourceEntries(sheet: Pick<Sheet, "classes" | "features" | "resources">): ResourceEntry[] {
  const resources = sheet.resources;
  if (!resources) return [];
  const order = classOrder(sheet);
  const rank = (r: CharacterResource) => order.indexOf(r.classKey);
  const sorted = [...resources.resources].sort((a, b) => rank(a) - rank(b) || a.gained - b.gained || a.name.localeCompare(b.name));
  const entries: ResourceEntry[] = [];
  for (const resource of sorted) {
    if (entries.some((entry) => entry.count.id === resource.count.id)) continue;
    entries.push({ resource, count: resource.count, spent: resources.spent[resource.count.id] ?? 0 });
  }
  return entries;
}

/** The resource of an option: the resource of its group, when the character has it. */
export function optionResource(feature: SheetFeature, resources: SheetResources | undefined): CharacterResource | undefined {
  if (feature.group?.kind !== "resource") return undefined;
  const id = feature.group.id;
  return resources?.resources.find((r) => r.id === id);
}

/** True when a resource has a unit name of its own: with none, its unit is "use" and "uses". */
export const hasUnitName = (unit: ResourceUnit) => unit.one !== DEFAULT_RESOURCE_UNIT.one || unit.many !== DEFAULT_RESOURCE_UNIT.many;

const REST_NAMES: Record<Rest, string> = { short: "Short rest", long: "Long rest", dawn: DAWN };
const REST_ORDER: Rest[] = ["short", "long", "dawn"];

/**
 * The tag of a resource: its rest rules in effect, in the order short rest, long rest, dawn, with the number that a
 * rest gives back when it is not all: ["Short rest: +4", "Long rest"]. A resource with no rule has no tag.
 */
export function restTag(rules: readonly RestRule[]): string[] | undefined {
  const sorted = [...rules].sort((a, b) => REST_ORDER.indexOf(a.rest) - REST_ORDER.indexOf(b.rest));
  const tag = sorted.map((rule) => (rule.amount === "all" ? REST_NAMES[rule.rest] : `${REST_NAMES[rule.rest]}: +${rule.amount}`));
  return tag.length > 0 ? tag : undefined;
}

/**
 * A click on a cost button: the id of the count, its new spent count, or null for an Unlimited resource, whose count
 * does not change, and the text of the status toast.
 */
export interface CountSpend {
  id: string;
  spent: number | null;
  status: string;
}

/**
 * A click on an item of the menu of a slot cost (ORC-470): the name of the feature, and the slot group to spend one
 * slot of. The sheet page reads the count left from the record and writes the status text (slotCostChange of cast.ts).
 */
export interface SlotSpend {
  name: string;
  slot: SlotGroup;
}

/** What a cost button spends (SheetPlay.onCost): units of a resource count, or one spell slot. */
export type CostSpend = CountSpend | SlotSpend;

/** "1 ki point", "3 ki points". */
export const unitAmount = (amount: number, unit: ResourceUnit) => `${amount} ${amount === 1 ? unit.one : unit.many}`;

/**
 * The text of the status toast after a click on a cost button (features-and-traits.md, "The status toast"):
 * "Flurry of Blows: 1 ki point spent, 5 left." From an Unlimited resource the text has no count that is left:
 * "Flurry of Blows: 1 use spent." `left` is the count left after the spend.
 */
export function costStatus(name: string, amount: number, unit: ResourceUnit, left: number | typeof UNLIMITED): string {
  const spent = `${name}: ${unitAmount(amount, unit)} spent`;
  return left === UNLIMITED ? `${spent}.` : `${spent}, ${left} left.`;
}
