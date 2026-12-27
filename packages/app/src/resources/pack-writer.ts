// The writer of the resource keys of a pack (features-and-traits.md, "A resource in a pack" and "The new amounts of a
// plain use"; homebrew-forms.md, "Resources" and "Cost"; ORC-477, ORC-478). The class form and the subclass form write
// a resource record, the cost of a feature, the costs of the picks of a selection and the app amount of a plain use in
// the Transit-JSON form of the store. The values round-trip with the reader (pack-resources.ts):
// readAmount(writeAmount(amount)) gives the same amount, and so do readFeatureCost and readPickCosts.

import { isStoredMap, tag, untag } from "@orc-alchemy/engine/2014/stored";
import type { StoredMap, StoredValue } from "../engine/engine-2014.ts";
import type { FeatureCost } from "../engine/feature-identity.ts";
import type { LevelStep, ResourceAmount } from "./amount.ts";
import { COST_KEY, PICK_COSTS_KEY } from "./pack-keys.ts";
import type { SelectionOption, StoredCost } from "./pack-resources.ts";

type Rec = StoredMap;

/** The level steps as a stored vector: `[{:from 1 :value v}]`. `write` makes the stored value of a step. */
export function writeSteps<T>(steps: readonly LevelStep<T>[], write: (value: T) => StoredValue = (v) => v as StoredValue): Rec[] {
  return steps.map((step) => ({ [tag("from")]: step.from, [tag("value")]: write(step.value) }));
}

/** An amount as its stored map. Only the keys that the amount has are written. A table value Unlimited is the keyword `:unlimited`. */
export function writeAmount(amount: ResourceAmount): Rec {
  const kind = { [tag("kind")]: tag(amount.kind) };
  if (amount.kind === "table") return { ...kind, [tag("steps")]: writeSteps(amount.steps, (v) => (typeof v === "number" ? v : tag(v))) };
  const adjust: Rec = {};
  if (amount.plus !== undefined) adjust[tag("plus")] = amount.plus;
  if (amount.min !== undefined) adjust[tag("min")] = amount.min;
  switch (amount.kind) {
    case "number":
      return { ...kind, [tag("value")]: amount.value, ...adjust };
    case "ability":
      return { ...kind, [tag("ability")]: tag(amount.ability), ...adjust };
    case "level":
    case "proficiency":
      return { ...kind, ...(amount.times === undefined ? {} : { [tag("times")]: amount.times }), ...adjust };
  }
}

/** A cost as its stored amount value: a number, :choice, or undefined for no cost (the key is then left out). */
const writeCost = (cost: FeatureCost | undefined): StoredValue | undefined =>
  cost?.kind === "fixed" ? cost.amount : cost?.kind === "chosen" ? tag("choice") : undefined;

/** `{:amount v}` for a cost, {} for no cost. */
const amountEntry = (cost: FeatureCost | undefined): Rec => {
  const value = writeCost(cost);
  return value === undefined ? {} : { [tag("amount")]: value };
};

/** The stored cost map of a feature: `{:resource k :amount n}`, `:choice` as the amount, no amount for no cost, or `{:slot true}`. */
export function writeFeatureCost(cost: StoredCost): Rec {
  if ("slot" in cost) return { [tag("slot")]: true };
  return { [tag("resource")]: tag(cost.resource), ...amountEntry(cost.cost) };
}

/**
 * The stored pick-costs map of a selection: `{:selection k :resource r :amount n :picks [{:name "Hook" :amount 2}]}`,
 * with no :amount for no cost and no :picks when no pick has its own amount.
 */
export function writePickCosts(resource: string, option: SelectionOption): Rec {
  const picks = Object.entries(option.costs).map(([name, cost]) => ({ [tag("name")]: name, ...amountEntry(cost) }));
  return {
    [tag("selection")]: tag(option.selection),
    [tag("resource")]: tag(resource),
    ...amountEntry(option.cost),
    ...(picks.length > 0 ? { [tag("picks")]: picks } : {}),
  };
}

/**
 * The item with each reference to the resource `key` changed (homebrew-forms.md, "The resource card"): the cost map of
 * each feature and each pick-costs map that names it. `change` gives the new map, or undefined to remove it; a
 * pick-costs vector with no map left goes.
 */
export function withResourceRefs(item: Rec, key: string, change: (ref: Rec) => Rec | undefined): Rec {
  const names = (value: unknown): value is Rec => isStoredMap(value) && untag(value[tag("resource")]) === key;
  const next: Rec = { ...item };
  const traits = item[tag("traits")];
  if (Array.isArray(traits))
    next[tag("traits")] = traits.map((trait) => {
      if (!isStoredMap(trait) || !names(trait[COST_KEY])) return trait;
      const { [COST_KEY]: cost, ...rest } = trait;
      const changed = change(cost as Rec);
      return changed ? { ...trait, [COST_KEY]: changed } : rest;
    });
  const entries = item[PICK_COSTS_KEY];
  if (Array.isArray(entries)) {
    const kept = entries.flatMap((entry) => (names(entry) ? (change(entry) ?? []) : [entry]));
    if (kept.length > 0) next[PICK_COSTS_KEY] = kept;
    else delete next[PICK_COSTS_KEY];
  }
  return next;
}
