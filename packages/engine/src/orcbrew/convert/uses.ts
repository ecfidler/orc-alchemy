// The traits of a stored 2014 pack item as features, with their uses: a
// number, a scaled amount (patch D8), or the amount that the app adds
// (ORC-476).
// Spec: docs/design/2014-engine.md ("2014 homebrew format at rest") and
// docs/design/features-and-traits.md ("The new amounts of a plain use").

import { nameToKey } from "../../core/template.ts";
import type { FeatureUsesSpec2014, LevelStep2014, OriginFeatureSpec2014, ScaledAmount2014 } from "../../format/srd51-schema.ts";
import type { StoredPath } from "../display.ts";
import { isNothing, isStoredMap, type StoredMap, type StoredValue } from "../stored.ts";
import { asAbility, asInt, asKey, asText, given, intFrom, mapsAt, type PackItem, readValue, report } from "./item.ts";

/** The app's own amount of a plain use, which wins over the amount of the "~:frequency". */
export const AMOUNT_KEY = "~:orc-alchemy.content/amount";

/** Each unit whose name is not the name of the recharge. A "rest" is a short or a long rest, and a day ends at dawn. */
const RECHARGES: Readonly<Record<string, string>> = { rest: "short-rest", day: "dawn" };

const SECTIONS: Readonly<Record<string, OriginFeatureSpec2014["section"]>> = { action: "action", "b-action": "bonus-action", reaction: "reaction" };

const adjustments = (map: StoredMap) => ({ ...given("plus", asInt(map["~:plus"])), ...given("min", asInt(map["~:min"])) });

const timesOf = (map: StoredMap) => {
  const times = map["~:times"];
  return typeof times === "number" && Number.isFinite(times) && times > 0 ? { times } : {};
};

/** A reader of a level step, whose value `read` reads. */
export const stepOf =
  <T>(read: (value: StoredValue) => T | undefined) =>
  (step: StoredValue): LevelStep2014<T> | undefined => {
    if (!isStoredMap(step)) return undefined;
    const from = intFrom(1)(step["~:from"] ?? null);
    const value = read(step["~:value"] ?? null);
    return from === undefined || value === undefined ? undefined : { from, value };
  };

export const inOrder = <T>(steps: readonly LevelStep2014<T>[]): LevelStep2014<T>[] => [...steps].sort((a, b) => a.from - b.from);

const readStepAmount = stepOf((value) => (asKey(value) === "unlimited" ? ("unlimited" as const) : intFrom(0)(value)));

/** An amount of the app: `{:kind :number :value n}`, `:ability`, `:level`, `:proficiency`, or a `:table` by level. */
export function readAppAmount(value: StoredValue): ScaledAmount2014 | undefined {
  if (!isStoredMap(value)) return undefined;
  const kind = asKey(value["~:kind"]);
  if (kind === "level" || kind === "proficiency") return { kind, ...timesOf(value), ...adjustments(value) };
  if (kind === "ability") {
    const ability = asAbility(value["~:ability"]);
    return ability && { kind, ability, ...adjustments(value) };
  }
  if (kind === "number") {
    const count = intFrom(0)(value["~:value"] ?? null);
    return count === undefined ? undefined : { kind, value: count, ...adjustments(value) };
  }
  const steps = kind === "table" && Array.isArray(value["~:steps"]) ? value["~:steps"].flatMap((step) => readStepAmount(step) ?? []) : [];
  return steps.length === 0 ? undefined : { kind: "table", steps: inOrder(steps) };
}

/** The amount of a "~:frequency": a number, or a scaled amount with one base. A map with no base counts as 0. */
export function readFrequencyAmount(value: StoredValue): ScaledAmount2014 | undefined {
  if (!isStoredMap(value)) {
    const count = asInt(value);
    return count === undefined ? undefined : { kind: "number", value: Math.max(0, count) };
  }
  const isOn = (key: string) => !isNothing(value[key]);
  const more = adjustments(value);
  if (isOn("~:ability")) {
    const ability = asAbility(value["~:ability"]);
    return ability && { kind: "ability", ability, ...more };
  }
  if (isOn("~:prof-bonus")) return { kind: "proficiency", ...more };
  if (isOn("~:level")) return { kind: "level", ...timesOf(value), ...more };
  return { kind: "number", value: 0, ...more };
}

/** The uses of a trait, or of a feat, or undefined for one without a "~:frequency". */
export function readUses(item: PackItem, trait: StoredMap, path: StoredPath): FeatureUsesSpec2014 | undefined {
  const frequency = trait["~:frequency"] ?? null;
  if (isNothing(frequency)) return undefined;
  if (!isStoredMap(frequency)) {
    report(item, [...path, "~:frequency"], "has a value that is not a number of uses, and the engine leaves it out");
    return undefined;
  }
  const own = trait[AMOUNT_KEY] ?? null;
  const amount =
    (own === null ? undefined : readValue(item, [...path, AMOUNT_KEY], own, "an amount of uses", readAppAmount)) ??
    readValue(item, [...path, "~:frequency", "~:amount"], frequency["~:amount"] ?? 1, "an amount of uses", readFrequencyAmount);
  const unit = asKey(frequency["~:units"]) ?? "none";
  return amount && { amount, recharge: RECHARGES[unit] ?? unit };
}

/** The section and the uses that a trait, or a feat, stores for its feature. */
export function readFeatureParts(item: PackItem, trait: StoredMap, path: StoredPath): Pick<OriginFeatureSpec2014, "section" | "uses"> {
  return { section: SECTIONS[asKey(trait["~:type"]) ?? ""] ?? "trait", ...given("uses", readUses(item, trait, path)) };
}

/** A trait of an item: its feature, and the stored map with its path. */
export interface TraitRow {
  feature: OriginFeatureSpec2014;
  trait: StoredMap;
  path: StoredPath;
}

/**
 * The traits of an item with their features. A second trait with the name of an
 * earlier one gets a number in its key, because the key makes the id of the
 * feature.
 */
export function readTraitRows(item: PackItem): TraitRow[] {
  const seen = new Map<string, number>();
  return mapsAt(item, ["~:traits"]).map(({ value: trait, path }) => {
    const name = asText(trait["~:name"]) ?? "[Missing Trait Name]";
    const slug = nameToKey(name);
    const count = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, count);
    const feature: OriginFeatureSpec2014 = {
      ...(count > 1 ? { key: `${slug}-${count}` } : {}),
      name,
      // The sheet of the old app shows the summary of a trait that has the two.
      text: asText(trait["~:summary"]) ?? asText(trait["~:description"]) ?? "",
      ...given("level", trait["~:level"] == null ? undefined : readValue(item, [...path, "~:level"], trait["~:level"], "a level", intFrom(1, 20))),
      ...readFeatureParts(item, trait, path),
    };
    return { feature, trait, path };
  });
}

/** The traits of an item as features. */
export const readTraits = (item: PackItem): OriginFeatureSpec2014[] => readTraitRows(item).map(({ feature }) => feature);
