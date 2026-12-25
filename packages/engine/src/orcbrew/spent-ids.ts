// The ids of the spent counts. Old records count the uses of a feature by its
// name, or by an id with its name: `class/fighter/Second Wind`. The 2014
// engine has the key of the feature in its id: `class/fighter/second-wind`.
// Spec: docs/design/2014-engine.md ("Play-state schema" and "Legacy DMV
// character and magic-item import/export").

import { classSpellCountId, ownCountFeatures2014, playCounts } from "../play/counts.ts";
import type { Built2014, Feature2014 } from "../rules2014/built.ts";
import { type Content2014, findRecord2014 } from "../rules2014/content.ts";
import { itemCountId2014 } from "../rules2014/item-facts.ts";
import { contentFor2014, type EvaluateOptions2014 } from "../rules2014/options.ts";
import { REMOVED_ITEMS } from "./removed-items.ts";
import type { NamedUses, StoredUses } from "./strict-play.ts";

/** The kinds of the old ids. A feature of an item, and one with no place, has the kind "other". */
type OldKind = "class" | "feat" | "race" | "background" | "other";

/** A count of a built character that can be spent. */
export interface SpentCount {
  id: string;
  kind: OldKind;
  /** The keys of its classes, or of its feat. */
  owners: readonly string[];
  /** The names of the feature in old records. */
  names: readonly string[];
  /** The other ids of the count: those of the features and the resources that share it. */
  otherIds?: readonly string[];
  /** Undefined for a feature with no uses in this engine, and for a count that this engine cannot know. */
  amount?: number | "unlimited";
  recharge?: string;
  /** True for the count of an item. The old engine had one use for its feature, whatever the quantity. */
  isItem?: true;
}

const KIND_OF_PREFIX: Readonly<Record<string, OldKind>> = {
  class: "class",
  subclass: "class",
  feat: "feat",
  race: "race",
  subrace: "race",
  background: "background",
};

/** The old names of the features whose name in this engine is another one. */
const OLD_FEATURE_NAMES: Readonly<Record<string, readonly string[]>> = {
  "background/acolyte/shelter-of-the-faithful": ["Shelter the Faithful"],
  "feat/grappler/grappler": ["Grappler Feat"],
  "feat/grappler/pin": ["Grappler"],
};

/** The names of a feature in old records. The old engine has the kind of an invocation, a boon and a fighting style in the name. */
function oldNamesOf({ id, name, pickGroup }: Pick<Feature2014, "id" | "name" | "pickGroup">): readonly string[] {
  const part = id.split("/")[2];
  if (part === "invocation") return [name, `Eldritch Invocation: ${name}`];
  if (part === "boon") return [name, `Pact Boon: ${name}`];
  if (pickGroup === "fighting-style") return [name, `${name} Fighting Style`, `${name} Style`];
  return OLD_FEATURE_NAMES[id] ?? [name];
}

/** The features that are not one of the resources, each with its uses. */
function featureCounts(built: Built2014): SpentCount[] {
  // An invocation that casts a spell has its uses on the spell.
  const costs = new Map(
    built.spellcasting.flatMap((c) => c.specialSpells.flatMap(({ invocationCost: cost }) => (cost ? [[cost.featureId, cost.uses] as const] : []))),
  );
  return ownCountFeatures2014(built).map(({ id, name, pickGroup, uses = costs.get(id) }) => {
    const [prefix = "", owner = ""] = id.split("/");
    return {
      id,
      kind: KIND_OF_PREFIX[prefix] ?? "other",
      owners: [owner],
      names: oldNamesOf({ id, name, pickGroup }),
      ...uses,
    };
  });
}

/** The resources. The old app gave one id to a resource and one to the feature with its text, such as Ki. */
function resourceCounts(built: Built2014): SpentCount[] {
  const names = new Map(built.features.map(({ id, name }) => [id, name]));
  return built.resources.map(({ id, name, memberIds, replaces, max, recharge }) => ({
    id,
    kind: "class",
    // `resource/<class key>/<resource key>`
    owners: memberIds.map((member) => member.split("/")[1] ?? ""),
    names: [name, ...replaces.flatMap((feature) => names.get(feature) ?? [])],
    otherIds: [...memberIds, ...replaces],
    amount: max,
    recharge,
  }));
}

/** The name of an item in the old feature list, where it is not the name of the item. */
const OLD_ITEM_NAMES: Readonly<Record<string, string>> = { "cloak-of-arachnida": "Cloak of Arachnidia" };

/** The counts of the items: each one of the row, and those of the options with their own uses. */
function itemCounts(built: Built2014, content: Content2014): SpentCount[] {
  const amounts = new Map(playCounts({ rules: "2014", built }).map(({ id, amount }) => [id, amount]));
  return built.itemUses.flatMap(({ id, key, name, uses, optionIds }) => {
    // Only the count of these items was a feature of the old engine.
    const wasFeature = findRecord2014(content, "magicItems", key)?.replacesEngineFeatures !== undefined;
    const names = wasFeature ? [OLD_ITEM_NAMES[key] ?? name.split(", ")[0]] : [];
    const item = { kind: "other", owners: [], isItem: true } as const;
    return [
      { ...item, id, names, amount: amounts.get(id), recharge: uses?.recharge },
      ...(uses?.options ?? []).map((_, i) => ({ ...item, id: optionIds[i] ?? "", names: [], amount: amounts.get(optionIds[i] ?? "") })),
    ];
  });
}

/** The counts of the spells with their own uses. The old engine had none of them. */
const spellCounts = (built: Built2014): SpentCount[] =>
  playCounts({ rules: "2014", built }).flatMap(({ id, kind, amount }) => (kind === "spell" ? [{ id, kind: "other", owners: [], names: [], amount }] : []));

/** The items that only the old engine has. convertRemovedItems moves their counts to custom items. */
const removedItemCounts = (): SpentCount[] =>
  REMOVED_ITEMS.map(({ identity, feature }) => ({ id: itemCountId2014(identity), kind: "other", owners: [], names: [feature], isItem: true }));

/** Each count that the character can spend, and each feature that can have an old count. */
export function spentCountsOf(built: Built2014, content: Content2014, heldItems: ReadonlySet<string>): SpentCount[] {
  const counts = [...resourceCounts(built), ...featureCounts(built), ...spellCounts(built), ...itemCounts(built, content)];
  const known = new Set(counts.map(({ id }) => id));
  return [...counts, ...removedItemCounts().filter(({ id }) => !known.has(id) && heldItems.has(id))];
}

/** The counts that an old id names: its own one, else those with its kind, its owner and its name. */
function countsOfId(id: string, counts: readonly SpentCount[]): SpentCount[] {
  const own = counts.filter((count) => count.id === id);
  if (own.length > 0) return own;
  const shared = counts.filter((count) => count.otherIds?.includes(id));
  if (shared.length > 0) return shared;
  const [kind = "", ...rest] = id.split("/");
  const owner = kind === "class" || kind === "feat" ? rest.shift() : undefined;
  const name = rest.join("/");
  const named = counts.filter((count) => count.names.includes(name));
  const sameKind = named.filter((count) => count.kind === kind && (owner === undefined || count.owners.includes(owner)));
  // The old engine did not know the place of a special attack, so a race feature can have the kind "other".
  return sameKind.length > 0 || kind !== "other" ? sameKind : named;
}

/** The first part of an id that has the name of a feature. The other ids, such as those of the resources and the pick groups, did not change. */
const OLD_KINDS: ReadonlySet<string> = new Set<OldKind>(["class", "feat", "race", "background", "other"]);

/**
 * The id of this engine for an id that an old record has for a feature: `class/fighter/Second Wind` gives
 * `class/fighter/second-wind`. An id that no feature of the character has stays the same.
 */
export function featureIdOf(id: string, built: Built2014, options?: EvaluateOptions2014): string {
  if (!OLD_KINDS.has(id.split("/")[0] ?? "") || built.features.some((feature) => feature.id === id)) return id;
  return countsOfId(id, spentCountsOf(built, contentFor2014(options), new Set()))[0]?.id ?? id;
}

/** The recharges of this engine for each unit of the old one. A "rest" is a short or a long rest. */
const RECHARGES_OF_UNIT: Readonly<Record<string, readonly string[]>> = { rest: ["short-rest"], day: ["dawn", "long-rest"], "no-recharge": ["none"] };

/** The counts that a name of an old record names. The unit tells two features with one name apart. */
function countsOfName({ unit, name }: NamedUses, counts: readonly SpentCount[]): SpentCount[] {
  const named = counts.filter((count) => count.names.includes(name));
  const recharges = RECHARGES_OF_UNIT[unit] ?? [unit];
  const sameUnit = named.filter(({ recharge }) => recharge !== undefined && recharges.includes(recharge));
  return sameUnit.length > 0 ? sameUnit : named;
}

/** The amount from which the old app keeps the uses that are left, and not one number for each spent circle. */
const OLD_POOL_FROM = 5;

/** The spent uses from the numbers of the old app: each spent circle from 0, or the one number of the uses that are left. */
function spentOfCircles(numbers: readonly number[], { amount, isItem }: SpentCount): number {
  if (amount === "unlimited") return 0;
  if (isItem) return Math.min(new Set(numbers).size, amount ?? Number.POSITIVE_INFINITY);
  if (amount !== undefined && amount >= OLD_POOL_FROM) return amount - Math.min(numbers[0] ?? amount, amount);
  return new Set(numbers.filter((number) => number < (amount ?? OLD_POOL_FROM))).size;
}

/** The spent uses by the ids of this engine, and the names of an old record that the character has no feature for. */
export interface SpentById {
  spent: Record<string, number>;
  notFound: NamedUses[];
}

/** An id that this engine has wins over an old id of the same count. Of two old ids, the larger count wins. */
function spentByOldIds(stored: Readonly<Record<string, number>>, counts: readonly SpentCount[]): Record<string, number> {
  const spent: Record<string, number> = {};
  for (const [id, uses] of Object.entries(stored)) {
    const found = countsOfId(id, counts);
    // An id that no feature has now stays: its pack can come back.
    for (const target of found.length > 0 ? found.map((count) => count.id) : [id]) spent[target] = stored[target] ?? Math.max(spent[target] ?? 0, uses);
  }
  return spent;
}

/** The uses of the unit `turn` have no count. */
const isCounted = ({ unit }: NamedUses) => unit !== "turn";

/** The spent uses of an old record by the ids of this engine. */
export function spentById(uses: StoredUses, counts: readonly SpentCount[]): SpentById {
  if (uses.by === "id") return { spent: spentByOldIds(uses.counts, counts), notFound: [] };
  const spent: Record<string, number> = {};
  const notFound: NamedUses[] = [];
  for (const named of uses.uses.filter(isCounted)) {
    const found = countsOfName(named, counts);
    if (found.length === 0) notFound.push(named);
    for (const target of found) {
      const count = typeof named.uses === "number" ? named.uses : spentOfCircles(named.uses, target);
      if (count > 0) spent[target.id] = Math.max(spent[target.id] ?? 0, count);
    }
  }
  return { spent, notFound };
}

/**
 * The old app had one count for the feature Mystic Arcanum, and each arcanum spell has a use of its own. The old count
 * does not say which spells are cast, so it goes to the first ones, the lowest level first.
 */
export function withArcanumUses(spent: Readonly<Record<string, number>>, built: Built2014): Record<string, number> {
  return built.spellcasting.reduce<Record<string, number>>((next, { classKey, specialSpells }) => {
    const featureId = `class/${classKey}/mystic-arcanum`;
    const { [featureId]: count = 0, ...others } = next;
    const arcana = specialSpells
      .filter((entry) => entry.mysticArcanumLevel !== undefined)
      .sort((a, b) => (a.mysticArcanumLevel ?? 0) - (b.mysticArcanumLevel ?? 0));
    if (count === 0 || arcana.length === 0) return next;
    return { ...others, ...Object.fromEntries(arcana.slice(0, count).map(({ source, spell }) => [classSpellCountId(classKey, source, spell), 1])) };
  }, spent);
}

/** The count of the uses. One number of the old app is a spent circle or the uses that are left, so its count is not known. */
export const countOfUses = ({ uses }: NamedUses): number | undefined => (typeof uses === "number" ? uses : uses.length > 1 ? new Set(uses).size : undefined);

/** The uses as their record has them, without Transit tags: the counts by name, or the texts "<name>-<number>", of each unit. */
export function usesAsStored(uses: readonly NamedUses[]): Record<string, Record<string, number> | string[]> {
  const units: Record<string, Record<string, number> | string[]> = {};
  for (const { unitKey, name, uses: count } of uses) {
    const stored = units[unitKey];
    if (typeof count === "number") units[unitKey] = { ...(Array.isArray(stored) ? {} : stored), [name]: count };
    else units[unitKey] = [...(Array.isArray(stored) ? stored : []), ...count.map((number) => `${name}-${number}`)];
  }
  return units;
}
