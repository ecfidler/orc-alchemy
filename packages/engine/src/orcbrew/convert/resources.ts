// The resources of a stored class or subclass, and the costs of its features
// and picks, under the keys that the app adds to a pack (ORC-476).
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest") and
// docs/design/features-and-traits.md ("A resource in a pack").

import type {
  ClassFeatureSpec2014,
  ClassResourceSpec2014,
  FeatureCost2014,
  LinkedResourceOption2014,
  ResourceFact2014,
  ResourceOptionSpec2014,
  ResourceUnit2014,
  RestRule2014,
} from "../../format/srd51-schema.ts";
import type { StoredPath } from "../display.ts";
import { isStoredMap, type StoredMap, type StoredValue } from "../stored.ts";
import { asKey, asText, given, intFrom, mapsAt, type PackItem, readValue } from "./item.ts";
import { inOrder, readAppAmount, readTraitRows, stepOf, type TraitRow } from "./uses.ts";

const RESOURCES = "~:orc-alchemy.content/resources";
const COST = "~:orc-alchemy.content/cost";
const PICK_COSTS = "~:orc-alchemy.content/pick-costs";

const RESTS: ReadonlySet<string> = new Set<RestRule2014["rest"]>(["short", "long", "dawn"]);

const isAbsent = (value: StoredValue | undefined): value is undefined | null => value === undefined || value === null;

/** The entries of a list that `read` can read. Another value, and an entry that it cannot read, give an issue. */
function readList<T>(item: PackItem, path: StoredPath, value: StoredValue | undefined, what: string, read: (entry: StoredMap) => T | undefined): T[] {
  if (isAbsent(value)) return [];
  const list = readValue(item, path, value, "a list", (entries) => (Array.isArray(entries) ? entries : undefined)) ?? [];
  return list
    .map((entry, i) => readValue(item, [...path, i], entry, what, (one) => (isStoredMap(one) ? read(one) : undefined)))
    .filter((entry) => entry !== undefined);
}

function readRest(rule: StoredMap): RestRule2014 | undefined {
  const rest = asKey(rule["~:rest"]);
  const amount = asKey(rule["~:amount"]) === "all" ? "all" : intFrom(1)(rule["~:amount"] ?? null);
  const from = isAbsent(rule["~:from"]) ? undefined : intFrom(1)(rule["~:from"]);
  if (rest === undefined || !RESTS.has(rest) || amount === undefined) return undefined;
  return { rest: rest as RestRule2014["rest"], amount, ...given("from", from) };
}

function readUnit(value: StoredValue): ResourceUnit2014 | undefined {
  const unit = isStoredMap(value) ? value : {};
  const one = asText(unit["~:one"]);
  const many = asText(unit["~:many"]);
  return one && many ? { one, many } : undefined;
}

/** A resource, or undefined and an issue for one without a key, a level or an amount. */
function readResource(item: PackItem, map: StoredMap, path: StoredPath): ClassResourceSpec2014 | undefined {
  const read = <T>(field: string, what: string, reader: (value: StoredValue) => T | undefined) =>
    readValue(item, [...path, field], map[field] ?? null, what, reader);
  const key = read("~:key", "the key of a resource", asKey);
  const level = read("~:level", "a level", intFrom(1, 20));
  const amount = read("~:amount", "an amount", readAppAmount);
  if (key === undefined || level === undefined || amount === undefined) return undefined;
  const list = <T>(field: string, what: string, reader: (entry: StoredMap) => T | undefined) => readList(item, [...path, field], map[field], what, reader);
  const fact = (entry: StoredMap): ResourceFact2014 | undefined => {
    const label = asText(entry["~:label"]);
    const steps = readList(item, [...path, "~:facts"], entry["~:steps"], "a level with a text", stepOf(asText));
    return label && steps.length > 0 ? { label, steps: inOrder(steps) } : undefined;
  };
  return {
    key,
    name: asText(map["~:name"]) ?? key,
    ...given("text", asText(map["~:description"])),
    level,
    ...given("unit", isAbsent(map["~:unit"]) ? undefined : read("~:unit", "a unit with a singular and a plural", readUnit)),
    amount,
    rest: list("~:rest", "a rest rule", readRest),
    ...given("die", inOrder(list("~:die", "a level with a die", stepOf(intFrom(1))))),
    ...given("facts", list("~:facts", "a fact with a label and steps", fact)),
  };
}

const readCost = (value: StoredValue): FeatureCost2014 | undefined => {
  if (asKey(value) === "choice") return { kind: "chosen" };
  const amount = intFrom(1)(value);
  return amount === undefined ? undefined : { kind: "fixed", amount };
};

/** The cost at `~:amount` of a map, or undefined for none. */
const costAt = (item: PackItem, map: StoredMap, path: StoredPath): FeatureCost2014 | undefined =>
  isAbsent(map["~:amount"]) ? undefined : readValue(item, [...path, "~:amount"], map["~:amount"], "a cost", readCost);

/** The cost of a trait: a spell slot, or an option of a resource. */
function readTraitCost(item: PackItem, { trait, path, feature }: TraitRow): { slot: true } | LinkedResourceOption2014 | undefined {
  if (isAbsent(trait[COST])) return undefined;
  const place = [...path, COST];
  const cost = readValue(item, place, trait[COST], "a cost", (value) => (isStoredMap(value) ? value : undefined));
  if (cost === undefined) return undefined;
  if (cost["~:slot"] === true) return { slot: true };
  const resource = readValue(item, [...place, "~:resource"], cost["~:resource"] ?? null, "the key of a resource", asKey);
  return resource === undefined ? undefined : { resource, option: { feature: feature.name, ...given("cost", costAt(item, cost, place)) } };
}

/** The costs of the picks of a selection. */
function readPickCosts(item: PackItem, map: StoredMap, path: StoredPath): LinkedResourceOption2014 | undefined {
  const keyAt = (field: string, what: string) => readValue(item, [...path, field], map[field] ?? null, what, asKey);
  const selection = keyAt("~:selection", "the key of a selection");
  const resource = keyAt("~:resource", "the key of a resource");
  if (selection === undefined || resource === undefined) return undefined;
  const picks = readList(item, [...path, "~:picks"], map["~:picks"], "a pick with a name and a cost", (pick) => {
    const name = asText(pick["~:name"]);
    const cost = readCost(pick["~:amount"] ?? null);
    return name && cost ? ([name, cost] as const) : undefined;
  });
  const costs = picks.length > 0 ? Object.fromEntries(picks) : undefined;
  return { resource, option: { selection, ...given("cost", costAt(item, map, path)), ...given("costs", costs) } };
}

/** The features of a class or subclass with their costs, and its resources with their options. */
export interface FeaturesAndResources {
  features?: ClassFeatureSpec2014[];
  resources?: ClassResourceSpec2014[];
  /** The options of resources that another record of the class gives, such as the Ki of the monk. */
  resourceOptions?: LinkedResourceOption2014[];
}

export function readFeaturesAndResources(item: PackItem): FeaturesAndResources {
  const links: LinkedResourceOption2014[] = [];
  const features = readTraitRows(item).map((row): ClassFeatureSpec2014 => {
    const { key, name, text, level = 1, section = "trait" } = row.feature;
    const cost = readTraitCost(item, row);
    if (cost && !("slot" in cost)) links.push(cost);
    const uses = row.feature.uses as ClassFeatureSpec2014["uses"];
    return { ...given("key", key), name, level, text, section, ...given("uses", uses), ...(cost && "slot" in cost ? { cost: { kind: "slot" } } : {}) };
  });
  links.push(...mapsAt(item, [PICK_COSTS]).flatMap(({ value, path }) => readPickCosts(item, value, path) ?? []));
  const optionsOf = (key: string): ResourceOptionSpec2014[] => links.filter(({ resource }) => resource === key).map(({ option }) => option);
  const resources = mapsAt(item, [RESOURCES]).flatMap(({ value, path }) => {
    const resource = readResource(item, value, path);
    return resource ? [{ ...resource, ...given("options", optionsOf(resource.key)) }] : [];
  });
  const own = new Set(resources.map(({ key }) => key));
  return {
    ...given("features", features),
    ...given("resources", resources),
    ...given(
      "resourceOptions",
      links.filter(({ resource }) => !own.has(resource)),
    ),
  };
}
