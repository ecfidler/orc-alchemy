// The features of the sheet: their uses, their sections, and scaled amounts.
import type { Feature } from "@pubdoor/dmv";
import { type AmountNumbers, type FormulaAmount, resourceAmountAt, UNLIMITED, type Unlimited } from "../resources/amount.ts";
import { unqualify, untag } from "./content.ts";
import type { SheetFeatureType } from "./feature-identity.ts";
import type { Sheet, SheetFeature } from "./sheet.ts";
import { abilityOfKey, capitalized, featureText, nameOf } from "./sheet-text.ts";

/** The name of the unit `day` on the sheet and in the forms (sheet-interactivity.md, "Feature uses"). The stored unit stays `day`. */
export const DAWN = "Dawn";

/** Whether a unit, bare or qualified, is `turn`: a feature with uses each turn has no circles. */
const isTurn = (units: string | null | undefined) => typeof units === "string" && unqualify(untag(units)) === "turn";

/**
 * When a feature's uses come back. A DMV "rest" is a short or a long rest, so a short rest is enough. The unit
 * `day` is "Dawn", and a turn says how many: "Once per turn", "2 per turn". A frequency with no unit, which a pack
 * can have, gives null: the bubble has no tag. The app amount of a plain use (resources/sheet-resources.ts) calls it again.
 */
export const recharge = (units: string | undefined, amount: number) => {
  if (typeof units !== "string" || units === "") return null;
  if (isTurn(units)) return amount === 1 ? "Once per turn" : `${amount} per turn`;
  const unit = unqualify(units).replace(/-/g, " ");
  // "7 days": the words of the record.
  if (/^\d/.test(unit)) return unit;
  if (unit === "rest" || unit === "short rest") return "Short rest";
  if (unit === "long rest") return "Long rest";
  if (unit === "day") return DAWN;
  return `Each ${unit}`;
};

/** A section of "Features & traits" on the sheet. */
export type FeatureSection = keyof Sheet["features"];

/** The sections of "Features & traits", in the order of the sheet: actions, bonus actions, reactions, traits. */
export const FEATURE_SECTIONS: readonly FeatureSection[] = ["actions", "bonusActions", "reactions", "traits"];

/**
 * How a feature's uses show: in a use bubble with circles, in a use bubble
 * with a pool, in a use bubble with no circles for uses each turn, or as
 * plain text with no bubble.
 */
export type UsesDisplay = { kind: "circles"; count: number } | { kind: "pool"; max: number } | { kind: "turn" } | { kind: "unlimited" } | { kind: "plain" };

/** The section of each homebrew feature type. A type the sheet does not know, "other", or none, is a trait. */
const SECTION_OF_TYPE: Record<string, FeatureSection> = {
  action: "actions",
  "b-action": "bonusActions",
  reaction: "reactions",
};

/**
 * How the uses of a feature show (homebrew-forms.md, "On the sheet"). The sheet
 * calls it to draw circles or a pool. No frequency is plain text. A frequency with no
 * amount is 1 use. An amount of 0 or fewer is plain text. The unit `turn` has
 * no circles (sheet-interactivity.md, "Feature uses"). 8 uses or fewer are
 * circles; more than 8 are a pool, such as Lay on Hands' 25 hit points. An Unlimited app amount (ORC-476) shows the
 * word "Unlimited", with no circles and no count.
 */
export function usesDisplay(frequency: { amount?: number | Unlimited | null; units?: string | null } | null | undefined): UsesDisplay {
  if (!frequency) return { kind: "plain" };
  if (frequency.amount === UNLIMITED) return { kind: "unlimited" };
  const amount = frequency.amount ?? 1;
  if (amount <= 0) return { kind: "plain" };
  if (isTurn(frequency.units)) return { kind: "turn" };
  if (amount > 8) return { kind: "pool", max: amount };
  return { kind: "circles", count: amount };
}

/**
 * The tag of a use bubble: when the uses come back. With 2024 recovery
 * rules, each rest, and the number of uses it gives back when it is not all:
 * "Short rest: +1, Long rest".
 */
export function recoveryTag(uses: Pick<NonNullable<SheetFeature["uses"]>, "recharge" | "recover">): string | undefined {
  if (!uses.recover?.length) return uses.recharge ?? undefined;
  return uses.recover.map(({ rest, amount }) => (amount === "all" ? rest : `${rest}: +${amount}`)).join(", ");
}

/**
 * The sheet section of a feature (homebrew-forms.md, "On the sheet"). `type`
 * is the feature's homebrew type: "action", "b-action", "reaction" or
 * "other", bare or as a qualified keyword. The uses preview of the homebrew
 * forms calls it (uses-preview.ts).
 */
export function sectionOf(type: string | null | undefined): FeatureSection {
  return SECTION_OF_TYPE[unqualify(type ?? "")] ?? "traits";
}

/** Clojure truth, which the engine uses for a base: any stored value but absent, null and false. */
const truthy = (value: unknown) => value !== undefined && value !== null && value !== false;
/** A stored number, or the default when the value is absent or is not a number. */
const numberOr = (value: unknown, fallback: number) => (typeof value === "number" ? value : fallback);

/**
 * The base that the engine reads from a scaled amount map: the stored
 * ability key, "prof", "level", or undefined for no base. scaledAmount has
 * the order and the rules. The uses control of the homebrew forms shows the
 * same base.
 */
export function scaledBase(amount: Record<string, unknown>): { ability: string } | "prof" | "level" | undefined {
  const ability = amount["~:ability"];
  if (typeof ability === "string") return { ability };
  if (truthy(amount["~:prof-bonus"])) return "prof";
  if (truthy(amount["~:level"])) return "level";
  return undefined;
}

/**
 * A scaled amount of a pack feature as a number, as engine 0.4.0 resolves it
 * when it evaluates a character (the fork's scaled-amount, patch D8;
 * homebrew-forms.md, "Stored shape"). `amount` is the stored map in verbose
 * Transit-JSON. The engine reads the bases in this order:
 *
 * - `:ability`, only when it is a keyword (a string here): the modifier of
 *   that ability, bare or qualified key. A key that is none of the six
 *   abilities gives 0.
 * - `:prof-bonus`, when it is truthy in Clojure (any value but absent, null
 *   and false): the proficiency bonus.
 * - `:level`, when it is truthy: the level times `:times` (1 when it is
 *   absent or not a number).
 * - No base gives 0.
 *
 * It adds `:plus` (0 when it is absent or not a number), then applies `:min`
 * only when it is a number. The uses preview of the homebrew forms calls it
 * for its example character; the sheet gets the engine's number. The app
 * computes the amount because one engine evaluation takes about 100 ms, too
 * slow for each change in the form. scaled-amount.test.ts compares it with
 * the golden character's numbers, and uses-parity.test.tsx with an engine
 * evaluation, so that drift in the engine is caught.
 */
export function scaledAmount(amount: Record<string, unknown>, numbers: AmountNumbers): number {
  // The stored map as an amount of the one amount rule of the app (resources/amount.ts). The engine amount has no table, thus no Unlimited.
  const from = scaledBase(amount);
  const min = amount["~:min"];
  const adjust = { plus: numberOr(amount["~:plus"], 0), ...(typeof min === "number" ? { min } : {}) };
  const known = typeof from === "object" ? abilityOfKey(from.ability) : null;
  const formula: FormulaAmount =
    from === "prof"
      ? { kind: "proficiency", ...adjust }
      : from === "level"
        ? { kind: "level", times: numberOr(amount["~:times"], 1), ...adjust }
        : known !== null
          ? { kind: "ability", ability: known, ...adjust }
          : { kind: "number", value: 0, ...adjust };
  return resourceAmountAt(formula, numbers);
}

/** The uses of a feature of the sheet. */
export type SheetUses = NonNullable<SheetFeature["uses"]>;

/**
 * A stored feature as the sheet shows it, for the uses preview of the homebrew forms (uses-preview.ts), which calls it
 * with the feature as the engine builds it: no use is spent, and it has no source. Its uses are in `uses`, not in the
 * text, because the sheet shows them in a use bubble. A feature whose uses show as plain text (an amount of 0 or
 * fewer) gets no `uses`.
 */
export function toSheetFeature({ name: ownName, description, type, frequency }: Pick<Feature, "name" | "description" | "type" | "frequency">): SheetFeature {
  const name = nameOf({ name: ownName });
  const feature: SheetFeature = {
    id: `other/${name}`,
    source: { kind: "other" },
    level: null,
    type: TYPE_OF_SECTION[sectionOf(type)],
    name,
    text: featureText(description ?? ""),
  };
  if (!frequency || usesDisplay(frequency).kind === "plain") return feature;
  const amount = frequency.amount ?? 1;
  const units = typeof frequency.units === "string" && frequency.units !== "" ? unqualify(frequency.units) : null;
  return { ...feature, uses: { amount, recharge: recharge(frequency.units, amount), units, name, spent: 0 } };
}

/** The type of the features of each section. */
export const TYPE_OF_SECTION: Record<FeatureSection, SheetFeatureType> = {
  actions: "action",
  bonusActions: "bonus action",
  reactions: "reaction",
  traits: "none",
};

/** The features of the four sections of the sheet, in the order of the sheet: actions, bonus actions, reactions, traits. */
export function allFeatures(features: Sheet["features"]): SheetFeature[] {
  return FEATURE_SECTIONS.flatMap((section) => features[section]);
}

/** The numbers in the text of a special attack. The sheet has only the text, so this reads back the last parts that toSpecialAttacks (sheet-features-2014.ts) writes. */
export function specialAttackParts(text: string): { toHit: number | null; save: { ability: string; dc: number } | null; damage: string | null } {
  const last = (part: RegExp) => [...text.matchAll(part)].at(-1);
  const toHit = last(/([+−])(\d+) to hit/g);
  const save = last(/DC(\d+) (\w+) save/g);
  const damage = last(/(\d+d\d+(?:[+−]\d+)?)(?: ([a-z]+))? damage/g);
  return {
    toHit: toHit ? Number(toHit[2]) * (toHit[1] === "+" ? 1 : -1) : null,
    save: save ? { ability: save[2]!, dc: Number(save[1]) } : null,
    damage: damage ? [damage[1]!, ...(damage[2] ? [capitalized(damage[2])] : [])].join(" ") : null,
  };
}
