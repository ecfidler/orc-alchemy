// Native 2014 (SRD 5.1) class resources, scaled feature uses, shared pools,
// option linking, and slot-cost tagging (ORC-240, docs/design/2014-engine.md).

import type {
  ClassResourceSpec2014,
  FactNumber2014,
  FeatureCost2014,
  FeatureUsesSpec2014,
  ItemRecharge,
  LevelStep2014,
  LinkedResourceOption2014,
  ResourceFact2014,
  ResourceOptionSpec2014,
  ResourceUnit2014,
  RestRule2014,
  ScaledAmount2014,
} from "../format/srd51-schema.ts";
import type {
  AbilityScores2014,
  Feature2014,
  FeatureSection2014,
  FeatureUses2014,
  Resource2014,
  ResourceFactValue2014,
  ResourceOptionLink2014,
} from "./built.ts";
import { withoutLinks2014 } from "./class-text.ts";

/** Sentinel value for an unlimited resource pool or feature use count. */
export const UNLIMITED_2014 = "unlimited" as const;
export type Unlimited2014 = typeof UNLIMITED_2014;

/** Default singular/plural unit when a resource spec does not name one. */
export const DEFAULT_RESOURCE_UNIT_2014: ResourceUnit2014 = { one: "use", many: "uses" };

/** Character numbers read when evaluating scaled amounts, dice, facts, and rest rules. */
export interface AmountNumbers2014 {
  /** Class level for a class/subclass feature or resource, else total character level. */
  level: number;
  proficiencyBonus: number;
  abilityModifiers: AbilityScores2014;
  /** The scores, for a fact that reads a score. */
  abilities?: AbilityScores2014;
}

/** A pick that a fact of a feature names, such as a terrain of Natural Explorer. */
export interface PendingPickFact2014 {
  featureId: string;
  label: string;
  name: string;
}

/** Unevaluated feature queued by a class, subclass, or choice builder for final resolution. */
export interface PendingFeature2014 {
  id: string;
  name: string;
  text: string;
  source: string;
  classKey?: string;
  subclassKey?: string;
  level?: number;
  pickGroup?: string;
  section: FeatureSection2014;
  uses?: FeatureUsesSpec2014;
  facts?: readonly ResourceFact2014[];
  cost?: FeatureCost2014;
}

/** Unevaluated class or subclass resource queued for final level/ability scaling and shared-pool merging. */
export interface PendingResource2014 {
  classKey: string;
  subclassKey?: string;
  source: string;
  spec: ClassResourceSpec2014;
}

/** An option of a resource that another record of the class gives, for example a subclass feature that spends Ki. */
export interface PendingResourceOption2014 extends LinkedResourceOption2014 {
  classKey: string;
}

/** Declares a feature that spends spell slots instead of a counted pool (for example Divine Smite). */
export interface SlotCostTag2014 {
  classKey: string;
  subclassKey?: string;
  featureName: string;
}

/** Evaluated level-dependent parts of a class resource. */
export interface ScaledResource2014 {
  amount: number | Unlimited2014;
  rest: RestRule2014[];
  die?: number;
  facts: ResourceFactValue2014[];
}

/** Input to `resolveFeaturesAndResources2014`. */
export interface ResolveFeaturesInput2014 {
  existingFeatures: readonly Feature2014[];
  pendingFeatures: readonly PendingFeature2014[];
  pendingPickFacts?: readonly PendingPickFact2014[];
  pendingResources: readonly PendingResource2014[];
  pendingResourceOptions?: readonly PendingResourceOption2014[];
  slotCostTags: readonly SlotCostTag2014[];
  classLevels: Readonly<Record<string, number>>;
  totalLevel: number;
  proficiencyBonus: number;
  abilityModifiers: AbilityScores2014;
  abilities?: AbilityScores2014;
}

/** Evaluated sheet features and class resources produced by `resolveFeaturesAndResources2014`. */
export interface ResolvedFeaturesAndResources2014 {
  features: Feature2014[];
  resources: Resource2014[];
}

/** Returns the value of the highest-threshold step whose `from <= level`, or `undefined` below the first step. */
export function stepAt2014<T>(steps: readonly LevelStep2014<T>[], level: number): T | undefined {
  let value: T | undefined;
  let bestFrom = Number.NEGATIVE_INFINITY;
  for (const step of steps) {
    if (step.from <= level && step.from >= bestFrom) {
      bestFrom = step.from;
      value = step.value;
    }
  }
  return value;
}

type FormulaAmount2014 = Exclude<ScaledAmount2014, { kind: "table" }>;

function formulaBase2014(amount: FormulaAmount2014, numbers: AmountNumbers2014): number {
  switch (amount.kind) {
    case "number":
      return amount.value;
    case "ability":
      return numbers.abilityModifiers[amount.ability];
    case "level":
      return numbers.level * (amount.times ?? 1);
    case "proficiency":
      return numbers.proficiencyBonus * (amount.times ?? 1);
  }
}

/**
 * Evaluates a `ScaledAmount2014` against `numbers`.
 * Formulas compute `base + (plus ?? 0)` and apply `min` when present.
 * Tables return the last step whose `from <= numbers.level`, or `0` below the first step.
 */
export function evaluateScaledAmount2014(amount: ScaledAmount2014, numbers: AmountNumbers2014): number | Unlimited2014 {
  if (amount.kind === "table") return stepAt2014(amount.steps, numbers.level) ?? 0;
  const total = formulaBase2014(amount, numbers) + (amount.plus ?? 0);
  return amount.min === undefined ? total : Math.max(total, amount.min);
}

function factNumber2014(spec: FactNumber2014, { level, proficiencyBonus, abilityModifiers, abilities }: AmountNumbers2014): number {
  const ofAbilities = spec.abilities ? Math.max(...spec.abilities.map((ability) => abilityModifiers[ability])) : 0;
  const ofScore = spec.score ? (abilities?.[spec.score] ?? 0) : 0;
  const sum = (spec.plus ?? 0) + level * (spec.level ?? 0) + proficiencyBonus * (spec.proficiency ?? 0) + ofAbilities + ofScore;
  const total = spec.roundUp ? Math.ceil(sum) : Math.floor(sum);
  return spec.min === undefined ? total : Math.max(total, spec.min);
}

/** The facts at the level, with their numbers. A fact with no step at the level is not there. */
function evaluateFacts2014(facts: readonly ResourceFact2014[] | undefined, numbers: AmountNumbers2014): ResourceFactValue2014[] {
  return (facts ?? []).flatMap(({ label, steps, number }) => {
    const text = stepAt2014(steps, numbers.level);
    if (text === undefined) return [];
    if (number === undefined) return [{ label, value: text }];
    const n = factNumber2014(number, numbers);
    // A true minus sign (U+2212), as on the sheet.
    const plain = n < 0 ? `\u2212${-n}` : String(n);
    return [{ label, value: text.replaceAll("{+n}", n < 0 ? plain : `+${n}`).replaceAll("{n}", plain) }];
  });
}

/** Evaluates a resource's maximum, active rest rules, die size, and level-scaled facts. */
export function scaleResource2014(spec: Pick<ClassResourceSpec2014, "amount" | "rest" | "die" | "facts">, numbers: AmountNumbers2014): ScaledResource2014 {
  const die = spec.die ? stepAt2014(spec.die, numbers.level) : undefined;
  return {
    amount: evaluateScaledAmount2014(spec.amount, numbers),
    rest: spec.rest.filter((rule) => rule.from === undefined || rule.from <= numbers.level),
    ...(die !== undefined ? { die } : {}),
    facts: evaluateFacts2014(spec.facts, numbers),
  };
}

/** Maps active rest rules to the primary `ItemRecharge` cadence. */
export function primaryRecharge2014(rest: readonly RestRule2014[]): ItemRecharge {
  if (rest.length === 0) return "none";
  if (rest.some((rule) => rule.rest === "short" && rule.amount === "all")) return "short-rest";
  if (rest.some((rule) => rule.rest === "long")) return "long-rest";
  if (rest.some((rule) => rule.rest === "short")) return "short-rest";
  if (rest.some((rule) => rule.rest === "dawn")) return "dawn";
  return "long-rest";
}

function largerAmount(a: number | Unlimited2014, b: number | Unlimited2014): number | Unlimited2014 {
  if (a === UNLIMITED_2014 || b === UNLIMITED_2014) return UNLIMITED_2014;
  return Math.max(a, b);
}

interface FeatureMeta {
  classKey?: string;
  subclassKey?: string;
}

interface FeaturePatch {
  resourceId?: string;
  cost?: FeatureCost2014;
}

/** The facts that name the picks of the player: one fact for each label, with the names in the order of the picks. */
function pickFactsOf(featureId: string, picks: readonly PendingPickFact2014[] = []): ResourceFactValue2014[] {
  const names = new Map<string, string[]>();
  for (const { label, name, ...pick } of picks) {
    if (pick.featureId === featureId) names.set(label, [...(names.get(label) ?? []), name.charAt(0).toUpperCase() + name.slice(1)]);
  }
  return [...names].map(([label, values]) => ({ label, value: values.join(", ") }));
}

function evaluatePendingFeature(
  pending: PendingFeature2014,
  { classLevels, totalLevel, proficiencyBonus, abilityModifiers, abilities, pendingPickFacts }: ResolveFeaturesInput2014,
): Feature2014 {
  let uses: FeatureUses2014 | undefined;
  const level = pending.classKey ? (classLevels[pending.classKey] ?? 0) : Math.max(1, totalLevel);
  const numbers: AmountNumbers2014 = { level, proficiencyBonus, abilityModifiers, abilities };
  if (pending.uses) {
    const amount = evaluateScaledAmount2014(pending.uses.amount, numbers);
    // An amount of 0 or less makes the feature a plain entry.
    if (amount === UNLIMITED_2014 || amount > 0) uses = { amount, recharge: pending.uses.recharge };
  }
  const facts = [...evaluateFacts2014(pending.facts, numbers), ...pickFactsOf(pending.id, pendingPickFacts)];
  return {
    id: pending.id,
    name: pending.name,
    text: withoutLinks2014(pending.text),
    source: pending.source,
    ...(pending.level !== undefined ? { level: pending.level } : {}),
    ...(pending.pickGroup !== undefined ? { pickGroup: pending.pickGroup } : {}),
    section: pending.section,
    ...(uses ? { uses } : {}),
    ...(facts.length > 0 ? { facts } : {}),
    ...(pending.cost ? { cost: pending.cost } : {}),
  };
}

function featureMatchesClass(feature: Feature2014, meta: FeatureMeta | undefined, classKey: string, subclassKey?: string): boolean {
  const fClass = meta?.classKey ?? feature.source;
  const classOk = fClass === classKey || feature.source.startsWith(`${classKey}/`);
  if (!classOk) return false;
  if (subclassKey === undefined) return true;
  return meta?.subclassKey === subclassKey || feature.source === subclassKey || feature.source === `${classKey}/${subclassKey}`;
}

function matchOptionSpec(
  option: ResourceOptionSpec2014,
  classKey: string,
  features: readonly Feature2014[],
  metaById: ReadonlyMap<string, FeatureMeta>,
): { feature: Feature2014; cost?: FeatureCost2014 }[] {
  if ("feature" in option) {
    return features
      .filter((f) => f.name === option.feature && featureMatchesClass(f, metaById.get(f.id), classKey))
      .map((feature) => ({ feature, cost: option.cost }));
  }
  return features
    .filter((f) => f.pickGroup === option.selection && featureMatchesClass(f, metaById.get(f.id), classKey))
    .map((feature) => ({ feature, cost: option.costs?.[feature.name] ?? option.cost }));
}

function dedupeStrings(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function mergeRestRules(a: readonly RestRule2014[], b: readonly RestRule2014[]): RestRule2014[] {
  const out = [...a];
  const seen = new Set(a.map((r) => `${r.rest}:${r.amount}:${r.from ?? ""}`));
  for (const rule of b) {
    const sig = `${rule.rest}:${rule.amount}:${rule.from ?? ""}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(rule);
  }
  return out;
}

function mergeOptionLinks(a: readonly ResourceOptionLink2014[], b: readonly ResourceOptionLink2014[]): ResourceOptionLink2014[] {
  const byId = new Map<string, ResourceOptionLink2014>();
  for (const link of [...a, ...b]) {
    if (!byId.has(link.featureId)) byId.set(link.featureId, link);
  }
  return [...byId.values()];
}

function mergeFacts(a: readonly ResourceFactValue2014[], b: readonly ResourceFactValue2014[]): ResourceFactValue2014[] {
  const seen = new Set<string>();
  const out: ResourceFactValue2014[] = [];
  for (const fact of [...a, ...b]) {
    if (seen.has(fact.label)) continue;
    seen.add(fact.label);
    out.push(fact);
  }
  return out;
}

function mergeSharedResource(existing: Resource2014, incoming: Resource2014): Resource2014 {
  const rest = mergeRestRules(existing.rest, incoming.rest);
  const die = existing.die !== undefined && incoming.die !== undefined ? Math.max(existing.die, incoming.die) : (existing.die ?? incoming.die);
  const gained =
    existing.gained !== undefined && incoming.gained !== undefined ? Math.min(existing.gained, incoming.gained) : (existing.gained ?? incoming.gained);
  const text = existing.text ?? incoming.text;
  return {
    ...existing,
    sources: dedupeStrings([...existing.sources, ...incoming.sources]),
    memberIds: dedupeStrings([...existing.memberIds, ...incoming.memberIds]),
    max: largerAmount(existing.max, incoming.max),
    rest,
    recharge: primaryRecharge2014(rest),
    ...(die !== undefined ? { die } : {}),
    facts: mergeFacts(existing.facts, incoming.facts),
    options: mergeOptionLinks(existing.options, incoming.options),
    replaces: dedupeStrings([...existing.replaces, ...incoming.replaces]),
    ...(text ? { text } : {}),
    ...(gained !== undefined ? { gained } : {}),
  };
}

function evaluateOneResource(
  pending: PendingResource2014,
  classLevel: number,
  proficiencyBonus: number,
  abilityModifiers: AbilityScores2014,
  features: readonly Feature2014[],
  metaById: ReadonlyMap<string, FeatureMeta>,
  patches: Map<string, FeaturePatch>,
): Resource2014 {
  const { spec } = pending;
  const scaled = scaleResource2014(spec, { level: classLevel, proficiencyBonus, abilityModifiers });
  const memberId = `resource/${pending.classKey}/${spec.key}`;
  const id = spec.shared ? `shared/${spec.shared}` : memberId;

  const replacedFeatures = spec.replaces
    ? features.filter((f) => f.name === spec.replaces && featureMatchesClass(f, metaById.get(f.id), pending.classKey, pending.subclassKey))
    : [];

  const optionLinks: ResourceOptionLink2014[] = [];
  const seenOptionIds = new Set<string>();
  for (const optSpec of spec.options ?? []) {
    for (const { feature, cost } of matchOptionSpec(optSpec, pending.classKey, features, metaById)) {
      const prev = patches.get(feature.id);
      patches.set(feature.id, { resourceId: id, cost: cost ?? prev?.cost });
      if (!seenOptionIds.has(feature.id)) {
        seenOptionIds.add(feature.id);
        optionLinks.push({ featureId: feature.id, featureName: feature.name, ...(cost ? { cost } : {}) });
      }
    }
  }

  const text = spec.text ?? replacedFeatures.find((f) => f.text)?.text;
  return {
    id,
    key: spec.shared ?? spec.key,
    classKey: pending.classKey,
    name: spec.name,
    source: pending.source,
    sources: [pending.source],
    memberIds: [memberId],
    ...(spec.shared ? { sharedKey: spec.shared } : {}),
    max: scaled.amount,
    recharge: primaryRecharge2014(scaled.rest),
    unit: spec.unit ?? DEFAULT_RESOURCE_UNIT_2014,
    rest: scaled.rest,
    ...(scaled.die !== undefined ? { die: scaled.die } : {}),
    facts: scaled.facts,
    options: optionLinks,
    replaces: replacedFeatures.map((f) => f.id),
    ...(text ? { text } : {}),
    gained: spec.level,
  };
}

function applyFeaturePatch(feature: Feature2014, patch: FeaturePatch | undefined): Feature2014 {
  if (!patch) return feature;
  const cost = patch.cost ?? feature.cost;
  const resourceId = patch.resourceId ?? feature.resourceId;
  return {
    ...feature,
    ...(cost ? { cost } : {}),
    ...(resourceId ? { resourceId } : {}),
  };
}

/** The resource with the options that other records of its class add to it. */
function withLinkedOptions(pending: PendingResource2014, links: readonly PendingResourceOption2014[]): PendingResource2014 {
  const { classKey, spec } = pending;
  const linked = links.filter((link) => link.classKey === classKey && (link.resource === spec.key || link.resource === spec.shared));
  return linked.length === 0 ? pending : { ...pending, spec: { ...spec, options: [...(spec.options ?? []), ...linked.map(({ option }) => option)] } };
}

/**
 * Evaluates scaled feature uses, resolves active class resources, joins shared
 * pools (`shared/<key>`), links resource options onto features, and applies
 * slot-cost tags while preserving all non-pending features.
 */
export function resolveFeaturesAndResources2014(input: ResolveFeaturesInput2014): ResolvedFeaturesAndResources2014 {
  const { existingFeatures, pendingFeatures, pendingResources, slotCostTags, classLevels, proficiencyBonus, abilityModifiers } = input;
  const existingIds = new Set(existingFeatures.map((f) => f.id));
  const metaById = new Map<string, FeatureMeta>();
  const combined: Feature2014[] = [...existingFeatures];

  for (const pending of pendingFeatures) {
    metaById.set(pending.id, { classKey: pending.classKey, subclassKey: pending.subclassKey });
    if (existingIds.has(pending.id)) continue;
    combined.push(evaluatePendingFeature(pending, input));
  }

  const patches = new Map<string, FeaturePatch>();
  const resourcesById = new Map<string, Resource2014>();

  for (const pending of pendingResources) {
    const classLevel = classLevels[pending.classKey] ?? 0;
    if (classLevel < pending.spec.level) continue;
    const withLinks = withLinkedOptions(pending, input.pendingResourceOptions ?? []);
    const resolved = evaluateOneResource(withLinks, classLevel, proficiencyBonus, abilityModifiers, combined, metaById, patches);
    const existing = resourcesById.get(resolved.id);
    resourcesById.set(resolved.id, existing ? mergeSharedResource(existing, resolved) : resolved);
  }

  for (const tag of slotCostTags) {
    for (const feature of combined) {
      if (feature.name !== tag.featureName) continue;
      if (!featureMatchesClass(feature, metaById.get(feature.id), tag.classKey, tag.subclassKey)) continue;
      const prev = patches.get(feature.id);
      patches.set(feature.id, { ...prev, cost: { kind: "slot" } });
    }
  }

  return {
    features: combined.map((feature) => applyFeaturePatch(feature, patches.get(feature.id))),
    resources: [...resourcesById.values()],
  };
}
