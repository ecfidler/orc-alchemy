// The features of the sheet: their uses and their sections.

import { unqualify, untag } from "@orc-alchemy/engine/2014/stored";
import { UNLIMITED, type Unlimited } from "../resources/amount.ts";
import type { SheetFeatureType } from "./feature-identity.ts";
import type { Sheet, SheetFeature } from "./sheet.ts";
import { capitalized } from "./sheet-text.ts";

/** The name of the unit `day` on the sheet and in the forms (sheet-interactivity.md, "Feature uses"). The stored unit stays `day`. */
export const DAWN = "Dawn";

/** Whether a unit, bare or qualified, is `turn`: a feature with uses each turn has no circles. */
const isTurn = (units: string | null | undefined) => typeof units === "string" && unqualify(untag(units)) === "turn";

/**
 * When a feature's uses come back. A DMV "rest" is a short or a long rest, so a short rest is enough. The unit
 * `day` is "Dawn", and a turn says how many: "Once per turn", "2 per turn". A frequency with no unit, which a pack
 * can have, gives null: the bubble has no tag.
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

/** The uses of a feature of the sheet. */
export type SheetUses = NonNullable<SheetFeature["uses"]>;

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
