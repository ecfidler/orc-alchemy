// The resources on the sheet (features-and-traits.md, "The resource control" and "The All tab"; ORC-469). toSheet
// adds them to a 2014 sheet with the spent count of each count. The box of "Features & traits" shows each count in
// the section Resources, and each option of a resource with its cost button in the section of its type. From ORC-476
// it also adds the resources of the loaded packs, and the app amounts of the plain uses (sheetWithResources).
import type { Built2014, StrictEntity } from "../engine/engine.ts";
import type { Ability, Sheet, SheetFeature } from "../engine/sheet.ts";
import { allFeatures, DAWN, type FeatureUses, featureUses, recharge } from "../engine/sheet-features.ts";
import type { SlotGroup } from "../engine/spells.ts";
import { featureSpent, resourceSpent, type SpentFeature } from "../engine/spent.ts";
import { hasOriginPick, rootOf } from "../engine/strict.ts";
import { type AmountNumbers, type ResourceAmount, type Rest, type RestRule, resourceAmountAt, UNLIMITED } from "./amount.ts";
import { NO_PACK_RESOURCES, type PackAmount, type PackResources } from "./pack-resources.ts";
import {
  type CharacterPack,
  type CharacterResource,
  type CharacterResources,
  characterResources,
  DEFAULT_RESOURCE_UNIT,
  isFeature,
  type ResourceCount,
  type ResourceSheet,
} from "./resources.ts";
import { type ResourceUnit, SRD_RESOURCES } from "./srd-resources.ts";

/** The resources of a sheet, with the spent count of each count. */
export interface SheetResources extends CharacterResources {
  /** The spent units of each count, by the id of the count, from 0 to its amount. An Unlimited count has 0. */
  spent: Record<string, number>;
  /**
   * The old keys of the counts, for the move of a record saved before ORC-467 (spent.ts): the unit and the name of
   * each replaced engine feature that had uses, with the id of its count.
   */
  oldKeys: SpentFeature[];
}

/**
 * The resources of a built sheet, with the spent counts of the record: the count by id, or the old count of the
 * replaced features. `pack` gives the resources and the options of the loaded packs.
 */
export function sheetResources(sheet: ResourceSheet, entity: StrictEntity, pack?: CharacterPack): SheetResources {
  const resources = characterResources(sheet, SRD_RESOURCES, pack);
  const all = allFeatures(sheet.features);
  const oldKeys = resources.resources.flatMap((r) => {
    const uses = all.find((f) => f.id === r.replaces)?.uses;
    return uses ? [{ id: r.count.id, units: uses.units, name: uses.name }] : [];
  });
  const spent: Record<string, number> = {};
  for (const count of resources.counts) {
    const amount = count.amount === UNLIMITED ? 0 : count.amount;
    spent[count.id] = resourceSpent(
      entity,
      count.id,
      oldKeys.filter((key) => key.id === count.id),
      amount,
    );
  }
  return { ...resources, spent, oldKeys };
}

/**
 * A sheet feature with the app amount of its plain use at the numbers: Unlimited has no spent count, and an amount of
 * 0 or less makes the feature a plain feature. `spentOf` gives the spent count for a number amount. A feature with no
 * engine uses does not change. withPackAmounts and the uses preview of the forms (engine/uses-preview.ts) call it.
 */
export function withAppAmount(feature: SheetFeature, amount: ResourceAmount, numbers: AmountNumbers, spentOf: (amount: number) => number): SheetFeature {
  const { uses, ...rest } = feature;
  if (!uses) return feature;
  const n = resourceAmountAt(amount, numbers);
  if (n === UNLIMITED) return { ...rest, uses: { ...uses, amount: n, spent: 0 } };
  if (n <= 0) return rest;
  return { ...rest, uses: { ...uses, amount: n, recharge: recharge(uses.units ?? undefined, n), spent: spentOf(n) } };
}

/** The parts of a sheet that the app amounts of the plain uses read. */
type AmountSheet = Pick<Sheet, "features" | "classes" | "abilities" | "proficiencyBonus" | "totalLevel">;

/**
 * The features of a sheet with the app amount of each plain use that a pack gives one (features-and-traits.md, "The
 * new amounts of a plain use"). The app amount wins over the engine amount. A class feature counts the level of its
 * class, each other feature the character level. The amount of a race, subrace or background feature applies only
 * when the character has that item of the pack. An Unlimited amount has no spent count; an amount of 0 or less makes
 * the feature a plain feature, as an engine amount does. A feature with no engine uses does not change.
 */
export function withPackAmounts(sheet: AmountSheet, entity: StrictEntity, amounts: readonly PackAmount[]): Sheet["features"] {
  // The amount of a race, subrace or background feature applies only with that item: the feature of another race can have the name.
  const root = rootOf(entity);
  const shown = amounts.filter((a) => a.origin === undefined || hasOriginPick(root, a.origin));
  if (shown.length === 0) return sheet.features;
  const abilityModifier = (ability: Ability) => sheet.abilities.find((a) => a.ability === ability)?.modifier ?? 0;
  const levelOf = ({ source }: SheetFeature) => (source.kind === "class" ? (sheet.classes.find((c) => c.key === source.key)?.level ?? 0) : sheet.totalLevel);
  const patch = (feature: SheetFeature): SheetFeature => {
    const { uses } = feature;
    const found = uses && shown.find((a) => isFeature(feature, a.feature));
    if (!uses || !found) return feature;
    const numbers = { level: levelOf(feature), proficiencyBonus: sheet.proficiencyBonus, abilityModifier };
    return withAppAmount(feature, found.amount, numbers, (amount) => featureSpent(entity, { id: feature.id, units: uses.units, name: uses.name }, amount));
  };
  const { actions, bonusActions, reactions, traits } = sheet.features;
  return { actions: actions.map(patch), bonusActions: bonusActions.map(patch), reactions: reactions.map(patch), traits: traits.map(patch) };
}

/**
 * The sheet with the app amounts of the plain uses and the resources (toSheet calls it last; ORC-476). `levels` gives
 * the subclass key of each class; `pack` is the resource data of the loaded packs (sheet-content.ts).
 */
export function sheetWithResources(sheet: Sheet, entity: StrictEntity, levels: Built2014["levels"], pack: PackResources = NO_PACK_RESOURCES): Sheet {
  const withAmounts: Sheet = { ...sheet, features: withPackAmounts(sheet, entity, pack.amounts) };
  const subclasses = Object.fromEntries(Object.entries(levels ?? {}).map(([key, level]) => [key, level?.subclass]));
  return { ...withAmounts, resources: sheetResources(withAmounts, entity, { data: pack, subclasses }) };
}

/**
 * The features with a spent count of the sheet, for the write of a count (spent.ts setFeatureSpent): each feature
 * with uses that the sheet shows, and the old key of each resource count. The engine features that a resource
 * replaces are not entries, so their counts do not move; the count of the resource takes their place.
 */
export function sheetSpentFeatures(sheet: Pick<Sheet, "features" | "resources">): SpentFeature[] {
  const replaced = new Set(sheet.resources?.replaced);
  const uses: SpentFeature[] = featureUses(sheet).filter((u: FeatureUses) => !replaced.has(u.id));
  return [...uses, ...(sheet.resources?.oldKeys ?? [])];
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
 * slot of. The sheet page reads the count left from the record and writes the status text (cast-apply.ts applySlotCost).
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
