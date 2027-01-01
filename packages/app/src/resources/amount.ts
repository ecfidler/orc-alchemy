// The amount of a resource and of a plain use (features-and-traits.md, "The parts of a resource" and "The new amounts
// of a plain use"; ORC-468), as the 2014 engine has it. The engine has the rules: evaluateScaledAmount gives the number
// of an amount for a character.
import type { LevelStep2014, RestRule2014, ScaledAmount2014 } from "../engine/engine-2014.ts";

/** A value from a level: the value of the last step whose `from` is the level or lower. */
export type LevelStep<T> = LevelStep2014<T>;

/** The highest level of a character, and of a class. */
export const MAX_LEVEL = 20;
/** True for a level: a whole number from 1 to 20. */
export const isLevel = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_LEVEL;

/** The value of an amount that has no count: the use bubble shows the word "Unlimited". */
export const UNLIMITED = "unlimited";
export type Unlimited = typeof UNLIMITED;

/**
 * An amount: a number, an ability modifier, a level times a number, the proficiency bonus times a number, or a table
 * by level whose value is a number or Unlimited. `times` is 1 when it is absent.
 */
export type ResourceAmount = ScaledAmount2014;

/** A rest rule: the rest gives back all the spent units or a number of them, from a class level when `from` is set. */
export type RestRule = RestRule2014;
/** A rest of a rest rule. "dawn" is the stored unit `day` of the sheet. */
export type Rest = RestRule["rest"];
