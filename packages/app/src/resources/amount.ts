// The amount of a resource and of a plain use (features-and-traits.md, "The parts of a resource" and "The new amounts
// of a plain use"; ORC-468). This module holds the one rule of the app for an amount: the resources (resources.ts)
// and the engine amount of a pack feature (scaledAmount in sheet-features.ts) call resourceAmountAt. It also gives the die,
// the facts and the rest rules of a resource at a level. The engine does no work for a resource.
import type { Ability } from "../engine/sheet.ts";

/** The numbers of a character that an amount reads. */
export interface AmountNumbers {
  /** The level that a level amount and a table count: the class level for a class or subclass feature, else the character level. */
  level: number;
  proficiencyBonus: number;
  abilityModifier: (ability: Ability) => number;
}

/** A value from a level: the value of the last step whose `from` is the level or lower. */
export interface LevelStep<T> {
  from: number;
  value: T;
}

/** The value of an amount that has no count: the use bubble shows the word "Unlimited". */
export const UNLIMITED = "unlimited";
export type Unlimited = typeof UNLIMITED;

/** What a formula adds: `plus` (0 when absent), then a minimum (none when absent). */
interface Adjust {
  plus?: number;
  min?: number;
}

/**
 * An amount: a number, an ability modifier, a level times a number, the proficiency bonus times a number, or a table
 * by level whose value is a number or Unlimited. `times` is 1 when it is absent.
 */
export type ResourceAmount =
  | ({ kind: "number"; value: number } & Adjust)
  | ({ kind: "ability"; ability: Ability } & Adjust)
  | ({ kind: "level"; times?: number } & Adjust)
  | ({ kind: "proficiency"; times?: number } & Adjust)
  | { kind: "table"; steps: LevelStep<number | Unlimited>[] };

/** The value of the steps at a level, or undefined below the first step. */
export function stepAt<T>(steps: readonly LevelStep<T>[], level: number): T | undefined {
  let value: T | undefined;
  for (const step of steps) if (step.from <= level) value = step.value;
  return value;
}

/** An amount that is not a table: it is always a number. */
export type FormulaAmount = Exclude<ResourceAmount, { kind: "table" }>;

/** The base of a formula amount before `plus` and `min`. */
function base(amount: FormulaAmount, numbers: AmountNumbers): number {
  switch (amount.kind) {
    case "number":
      return amount.value;
    case "ability":
      return numbers.abilityModifier(amount.ability);
    case "level":
      return numbers.level * (amount.times ?? 1);
    case "proficiency":
      return numbers.proficiencyBonus * (amount.times ?? 1);
  }
}

/**
 * The amount at the numbers of a character. A formula adds `plus`, then applies `min`. A table gives the value of its
 * last step at the level, or 0 below the first step.
 */
export function resourceAmountAt(amount: FormulaAmount, numbers: AmountNumbers): number;
export function resourceAmountAt(amount: ResourceAmount, numbers: AmountNumbers): number | Unlimited;
export function resourceAmountAt(amount: ResourceAmount, numbers: AmountNumbers): number | Unlimited {
  if (amount.kind === "table") return stepAt(amount.steps, numbers.level) ?? 0;
  const total = base(amount, numbers) + (amount.plus ?? 0);
  return amount.min === undefined ? total : Math.max(total, amount.min);
}

/** A rest of a rest rule. "dawn" is the stored unit `day` of the sheet. */
export type Rest = "short" | "long" | "dawn";

/** A rest rule: the rest gives back all the spent units or a number of them, from a class level when `from` is set. */
export interface RestRule {
  rest: Rest;
  amount: "all" | number;
  from?: number;
}

/** A fact by level, for example "Max CR" with "1/4", "1/2" and "1". */
export interface ResourceFact {
  label: string;
  steps: LevelStep<string>[];
}

/** The parts of a resource that a level changes. */
export interface Scaling {
  amount: ResourceAmount;
  rest: RestRule[];
  /** The die size from each level step, for example d6 from level 1 and d8 from level 5. */
  die?: LevelStep<number>[];
  facts?: ResourceFact[];
}

/** The parts of a resource at a class level. */
export interface ScaledResource {
  amount: number | Unlimited;
  /** The rest rules in effect at the level, in the order of the record. */
  rest: RestRule[];
  /** The die size, for example 8 for a d8, when the resource has a die. */
  die?: number;
  /** The value of each fact at the level. A fact with no step at the level is not there. */
  facts: { label: string; value: string }[];
}

/** The amount, the rest rules, the die and the facts of a resource at the numbers of a character. */
export function scaleResource(resource: Scaling, numbers: AmountNumbers): ScaledResource {
  const die = resource.die && stepAt(resource.die, numbers.level);
  const facts = (resource.facts ?? []).flatMap(({ label, steps }) => {
    const value = stepAt(steps, numbers.level);
    return value === undefined ? [] : [{ label, value }];
  });
  return {
    amount: resourceAmountAt(resource.amount, numbers),
    rest: resource.rest.filter((rule) => rule.from === undefined || rule.from <= numbers.level),
    ...(die === undefined ? {} : { die }),
    facts,
  };
}
