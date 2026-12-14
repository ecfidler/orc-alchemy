// The reader of the resource keys of a pack (features-and-traits.md, "A resource in a pack" and "The new amounts of a
// plain use"; ORC-476). A pack stores its resources, the costs of its features, the costs of the picks of a selection
// and the app amount of a plain use under four keys of the namespace orc-alchemy.content (pack-keys.ts). The engine
// ignores them.
// readPackResources reads them from the loaded packs, in the Transit-JSON form of the store; sheet-content.ts calls it,
// and characterResources (resources.ts) and sheetWithResources (sheet-resources.ts) use the result. A value that is not
// valid is left out: the sheet never shows an error for a pack.
import { BACKGROUND_TYPE, disabledInFile, FEAT_TYPE, isMap, itemsAt, maps, optionKeyOf, SUBRACE_TYPE, tag, untag } from "../engine/content.ts";
import type { FeatureCost, FeatureSource } from "../engine/feature-identity.ts";
import { abilityOfKey } from "../engine/sheet-text.ts";
import { type LevelStep, type ResourceAmount, type ResourceFact, type Rest, type RestRule, UNLIMITED, type Unlimited } from "./amount.ts";
import { AMOUNT_KEY, COST_KEY, PICK_COSTS_KEY, RESOURCES_KEY } from "./pack-keys.ts";
import type { FeatureRef, ResourceOption, ResourceRecord, ResourceUnit, SelectionOption } from "./srd-resources.ts";

/** A resource of a pack class or subclass: it has its own name and text, and no engine feature that it replaces. */
export interface PackResourceRecord extends ResourceRecord {
  /** The subclass key, for a resource of a subclass: it shows only when the character has that subclass. */
  subclass?: string;
  name: string;
  text: string;
}

/** An option of a resource of a class: a feature with a cost that names the resource, or the picks of a selection. */
export interface PackOption {
  /** The class key of the resource, and the resource key in that class. */
  class: string;
  resource: string;
  option: ResourceOption;
}

/**
 * The pack item of the app amount of a race, subrace or background feature, by its option key: the amount applies
 * only to a character with that item. `race` is the race key of a subrace.
 */
export interface AmountOrigin {
  kind: "race" | "subrace" | "background";
  key: string;
  race?: string;
}

/** The app amount of a plain use of a feature, and the item that gives it for a race, subrace or background feature. */
export interface PackAmount {
  feature: FeatureRef;
  amount: ResourceAmount;
  origin?: AmountOrigin;
}

/** The resource data of the loaded packs. */
export interface PackResources {
  resources: PackResourceRecord[];
  options: PackOption[];
  /** The features with a slot cost. */
  slotCosts: FeatureRef[];
  amounts: PackAmount[];
}

/** No pack data. */
export const NO_PACK_RESOURCES: PackResources = { resources: [], options: [], slotCosts: [], amounts: [] };

type Rec = Record<string, unknown>;

const at = (map: Rec, name: string) => map[tag(name)];
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined);
const text = (value: unknown) => (typeof value === "string" ? value : undefined);
/** A keyword value as its name, or undefined for a value that is not a keyword or a string. */
const keyword = (value: unknown) => (typeof value === "string" && value !== "" ? untag(value) : undefined);

/** The steps of a value by level, sorted by level; a step whose value `read` refuses is left out. */
function steps<T>(value: unknown, read: (v: unknown) => T | undefined): LevelStep<T>[] {
  return maps(value)
    .flatMap((step) => {
      const from = num(at(step, "from"));
      const v = read(at(step, "value"));
      return from === undefined || v === undefined ? [] : [{ from, value: v }];
    })
    .sort((a, b) => a.from - b.from);
}

const tableValue = (value: unknown): number | Unlimited | undefined => num(value) ?? (keyword(value) === UNLIMITED ? UNLIMITED : undefined);

/** An amount map: `{:kind :number :value n}`, `:ability`, `:level`, `:proficiency` (each with `:plus` and `:min`), or `{:kind :table :steps [...]}`. */
export function readAmount(value: unknown): ResourceAmount | undefined {
  if (!isMap(value)) return undefined;
  const plus = num(at(value, "plus"));
  const min = num(at(value, "min"));
  const adjust = { ...(plus === undefined ? {} : { plus }), ...(min === undefined ? {} : { min }) };
  const times = num(at(value, "times"));
  switch (keyword(at(value, "kind"))) {
    case "number": {
      const n = num(at(value, "value"));
      return n === undefined ? undefined : { kind: "number", value: n, ...adjust };
    }
    case "ability": {
      const ability = abilityOfKey(at(value, "ability"));
      return ability === null ? undefined : { kind: "ability", ability, ...adjust };
    }
    case "level":
    case "proficiency":
      return { kind: keyword(at(value, "kind")) as "level" | "proficiency", ...(times === undefined ? {} : { times }), ...adjust };
    case "table": {
      const table = steps(at(value, "steps"), tableValue);
      return table.length === 0 ? undefined : { kind: "table", steps: table };
    }
    default:
      return undefined;
  }
}

const RESTS: readonly string[] = ["short", "long", "dawn"] satisfies Rest[];

function readRest(value: unknown): RestRule[] {
  return maps(value).flatMap((rule) => {
    const rest = keyword(at(rule, "rest"));
    const raw = at(rule, "amount");
    const amount = keyword(raw) === "all" ? "all" : num(raw);
    const from = num(at(rule, "from"));
    if (rest === undefined || !RESTS.includes(rest) || amount === undefined) return [];
    return [{ rest: rest as Rest, amount, ...(from === undefined ? {} : { from }) }];
  });
}

function readFacts(value: unknown): ResourceFact[] {
  return maps(value).flatMap((fact) => {
    const label = text(at(fact, "label"));
    return label === undefined ? [] : [{ label, steps: steps(at(fact, "steps"), text) }];
  });
}

function readUnit(value: unknown): ResourceUnit | undefined {
  if (!isMap(value)) return undefined;
  const one = text(at(value, "one"));
  const many = text(at(value, "many"));
  return one && many ? { one, many } : undefined;
}

/**
 * A resource record of a class or a subclass, or undefined when it has no key, no valid level (a whole number of 1 or
 * more) or no valid amount. The preview of the resource card of the forms reads its record with it too (ORC-477).
 */
export function readResource(value: Rec, classKey: string, subclass: string | undefined): PackResourceRecord | undefined {
  const key = keyword(at(value, "key"));
  const level = num(at(value, "level"));
  const amount = readAmount(at(value, "amount"));
  if (key === undefined || level === undefined || !Number.isInteger(level) || level < 1 || amount === undefined) return undefined;
  const unit = readUnit(at(value, "unit"));
  const die = steps(at(value, "die"), num);
  const facts = readFacts(at(value, "facts"));
  return {
    key,
    class: classKey,
    ...(subclass === undefined ? {} : { subclass }),
    level,
    name: text(at(value, "name")) || key,
    text: text(at(value, "description")) ?? "",
    ...(unit ? { unit } : {}),
    amount,
    rest: readRest(at(value, "rest")),
    ...(die.length > 0 ? { die } : {}),
    ...(facts.length > 0 ? { facts } : {}),
  };
}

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
  if (!isMap(cost)) return undefined;
  if (at(cost, "slot") === true) return { slot: true };
  const resource = keyword(at(cost, "resource"));
  const amount = costOf(at(cost, "amount"));
  return resource === undefined ? undefined : { resource, ...(amount ? { cost: amount } : {}) };
}

/** The packs of the loaded packs (a map of pack name to plugin), without a pack that the old app's flag turns off. */
export const enabledPlugins = (homebrew: unknown): Rec[] =>
  isMap(homebrew) ? Object.values(homebrew).filter((p): p is Rec => isMap(p) && !disabledInFile(p)) : [];

/** The items of one content type of a pack, without the items that the old app's flag turns off. */
export const itemsOf = (plugin: Rec, type: string): Rec[] =>
  Object.values(itemsAt(plugin, tag(type)) ?? {}).filter((item): item is Rec => isMap(item) && !disabledInFile(item));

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

/** The options, the slot costs and the amounts of the traits of a class or a subclass, and its own resources and pick costs. */
function readClassItem(item: Rec, source: Extract<FeatureSource, { kind: "class" }>, out: PackResources) {
  for (const value of maps(item[RESOURCES_KEY])) {
    const record = readResource(value, source.key, source.subclass);
    if (record) out.resources.push(record);
  }
  for (const entry of maps(item[PICK_COSTS_KEY])) {
    const read = readPickCosts(entry);
    if (read) out.options.push({ class: source.key, ...read });
  }
  for (const trait of maps(at(item, "traits"))) {
    const name = text(at(trait, "name"));
    const cost = readFeatureCost(trait);
    if (!name || !cost) continue;
    const feature: FeatureRef = { source, name };
    if ("slot" in cost) out.slotCosts.push(feature);
    else out.options.push({ class: source.key, resource: cost.resource, option: { feature, ...(cost.cost ? { cost: cost.cost } : {}) } });
  }
  readAmounts(item, source, out);
}

/** The app amounts of the traits of an item, and of the item itself for a feat. `origin` names a race, subrace or background item. */
function readAmounts(item: Rec, source: FeatureSource, out: PackResources, more: { own?: boolean; origin?: AmountOrigin } = {}) {
  const features = [...(more.own ? [item] : []), ...maps(at(item, "traits"))];
  for (const feature of features) {
    const name = text(at(feature, "name"));
    const amount = readAmount(feature[AMOUNT_KEY]);
    if (name && amount) out.amounts.push({ feature: { source, name }, amount, ...(more.origin ? { origin: more.origin } : {}) });
  }
}

/** The app amounts of the races, subraces and backgrounds of a pack, each with its item by option key (optionKeyOf). */
function readOriginAmounts(plugin: Rec, out: PackResources) {
  for (const item of itemsOf(plugin, "orcpub.dnd.e5/races"))
    readAmounts(item, { kind: "race" }, out, { origin: { kind: "race", key: optionKeyOf("orcpub.dnd.e5/races", item) } });
  for (const item of itemsOf(plugin, SUBRACE_TYPE)) {
    const race = keyword(at(item, "race"));
    readAmounts(item, { kind: "race" }, out, { origin: { kind: "subrace", key: optionKeyOf(SUBRACE_TYPE, item), ...(race ? { race } : {}) } });
  }
  for (const item of itemsOf(plugin, BACKGROUND_TYPE))
    readAmounts(item, { kind: "background" }, out, { origin: { kind: "background", key: optionKeyOf(BACKGROUND_TYPE, item) } });
}

/** The resource data of the loaded packs (a map of pack name to plugin, Transit-JSON). A pack that the old app's flag turns off is left out. */
export function readPackResources(homebrew: unknown): PackResources {
  const out: PackResources = { resources: [], options: [], slotCosts: [], amounts: [] };
  for (const plugin of enabledPlugins(homebrew)) {
    for (const item of itemsOf(plugin, "orcpub.dnd.e5/classes")) {
      const key = keyword(at(item, "key"));
      if (key) readClassItem(item, { kind: "class", key }, out);
    }
    for (const item of itemsOf(plugin, "orcpub.dnd.e5/subclasses")) {
      const key = keyword(at(item, "key"));
      const classKey = keyword(at(item, "class"));
      if (key && classKey) readClassItem(item, { kind: "class", key: classKey, subclass: key }, out);
    }
    for (const item of itemsOf(plugin, FEAT_TYPE)) {
      const key = keyword(at(item, "key"));
      if (key) readAmounts(item, { kind: "feat", key }, out, { own: true });
    }
    readOriginAmounts(plugin, out);
  }
  return out;
}
