// The two amounts of a plain use that the app computes (homebrew-forms.md, "Amounts that the app computes" and "Uses
// control"; features-and-traits.md, "The new amounts of a plain use"; ORC-477): the proficiency bonus times a number
// above 1, and a table by level. The form writes such an amount under :orc-alchemy.content/amount of the feature, and
// keeps an engine amount above 0 in :frequency, because an app amount takes effect only on a feature with engine
// uses: the proficiency bonus for "Proficiency bonus × n", and for a table its first number above 0 in the order of
// the levels (1 when the table has none, for example when each row is Unlimited). Each change gives the frequency and
// the app amount to store; uses.ts makes the frequency.
import type { StoredMap } from "../../engine/engine-2014.ts";
import { type LevelStep, type ResourceAmount, UNLIMITED, type Unlimited } from "../../resources/amount.ts";
import { AMOUNT_KEY } from "../../resources/pack-keys.ts";
import { readAmount } from "../../resources/pack-resources.ts";
import { writeAmount } from "../../resources/pack-writer.ts";
import { amountOf, baseOf, scaledNumber, type UsesKind, usesKind, withBase, withFixed, withKind, withScaledNumber } from "./uses.ts";

type TransitMap = StoredMap;

/** The kinds of the Uses toggle, with By level: a table by level. */
export type AmountKind = UsesKind | "level";

/** A value of a table: a number or Unlimited. */
export type TableValue = number | Unlimited;

/** What the form stores for the uses of a feature: its :frequency and its app amount (undefined removes each key). */
export interface FeatureUsesValue {
  frequency: TransitMap | undefined;
  amount: TransitMap | undefined;
}

/** The app amount of a stored feature, or undefined. */
export const appAmountOf = (feature: TransitMap): ResourceAmount | undefined => readAmount(feature[AMOUNT_KEY]);

/** The kind of the uses of a stored feature: By level for a table with a frequency, else the kind of the frequency. */
export function featureUsesKind(feature: TransitMap): AmountKind {
  const kind = usesKind(feature["~:frequency"]);
  return kind !== "none" && appAmountOf(feature)?.kind === "table" ? "level" : kind;
}

/** The n of "Proficiency bonus × n": the times of an app amount of the proficiency bonus, else 1. */
export function profTimes(feature: TransitMap): number {
  const amount = appAmountOf(feature);
  return amount?.kind === "proficiency" ? (amount.times ?? 1) : 1;
}

/** The steps of the table of a stored feature, or none. */
export function tableSteps(feature: TransitMap): LevelStep<TableValue>[] {
  const amount = appAmountOf(feature);
  return amount?.kind === "table" ? amount.steps : [];
}

/** The engine amount of a table: its first number above 0 in the order of the levels, or 1 when it has none. */
export function engineAmount(steps: readonly LevelStep<TableValue>[]): number {
  const first = [...steps].sort((a, b) => a.from - b.from).find((step) => step.value !== UNLIMITED && step.value > 0);
  return first ? (first.value as number) : 1;
}

/**
 * The app amount for a scaled frequency and the n of the proficiency bonus: the proficiency bonus times n, with the
 * plus and the minimum of the frequency, when the base is the proficiency bonus and n is above 1. Else none.
 */
function appProficiency(frequency: unknown, times: number): TransitMap | undefined {
  if (baseOf(frequency) !== "prof" || times <= 1) return undefined;
  const plus = scaledNumber(frequency, "plus");
  const min = scaledNumber(frequency, "min");
  return writeAmount({
    kind: "proficiency",
    times,
    ...(typeof plus === "number" ? { plus } : {}),
    ...(typeof min === "number" ? { min } : {}),
  });
}

/** The table as the app amount, with its engine amount in the frequency. */
export function withTable(feature: TransitMap, steps: LevelStep<TableValue>[]): FeatureUsesValue {
  return { frequency: withFixed(feature["~:frequency"], engineAmount(steps)), amount: writeAmount({ kind: "table", steps }) };
}

/**
 * The uses after a press of a kind. By level starts with one row: from `firstLevel`, with the fixed amount of the
 * frequency, or 1. Each other kind removes the app amount.
 */
export function withAmountKind(feature: TransitMap, kind: AmountKind, firstLevel: number): FeatureUsesValue {
  const frequency = feature["~:frequency"];
  if (kind === featureUsesKind(feature)) return { frequency: frequency as TransitMap | undefined, amount: feature[AMOUNT_KEY] as TransitMap | undefined };
  if (kind === "level") {
    const fixed = amountOf(frequency);
    return withTable(feature, [{ from: firstLevel, value: typeof fixed === "number" && fixed > 0 ? fixed : 1 }]);
  }
  return { frequency: withKind(frequency, kind), amount: undefined };
}

/** The uses with a fixed amount: no app amount. */
export const withFixedUses = (feature: TransitMap, n: number): FeatureUsesValue => ({ frequency: withFixed(feature["~:frequency"], n), amount: undefined });

/** The uses with a new base of a scaled amount. A new base has n = 1, thus no app amount. */
export const withAmountBase = (feature: TransitMap, base: string): FeatureUsesValue => ({
  frequency: withBase(feature["~:frequency"], base),
  amount: undefined,
});

/**
 * The uses with a number of the scaled amount. The n of the proficiency bonus is in the app amount only: the engine
 * reads no :times with the proficiency bonus. The n of a level is in the frequency. A plus or a minimum goes in the
 * frequency and in the app amount.
 */
export function withAmountNumber(feature: TransitMap, key: "times" | "plus" | "min", value: number | undefined): FeatureUsesValue {
  const frequency = feature["~:frequency"];
  if (key === "times" && baseOf(frequency) === "prof") return { frequency: frequency as TransitMap, amount: appProficiency(frequency, value ?? 1) };
  const next = withScaledNumber(frequency, key, value);
  return { frequency: next, amount: appProficiency(next, profTimes(feature)) };
}
