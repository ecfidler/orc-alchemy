// The worn pair of a 2014 character: the equipped armor and shield, and the Armor Class that they give (ORC-571,
// docs/design/inventory.md "Equipped" and "How the app reads a saved character").

import type { Base, Reader } from "../core/modifiers.ts";
import { type Built2014, m2014 } from "./built.ts";
import { type AcSummary2014, computeArmorClass2014, type WornChoice2014 } from "./combat.ts";

const AC_DEPS = ["abilityModifiers", "armorClassFormulas", "carriedArmors", "acBonuses"] as const;

type WornPairKey = "wornArmor" | "wornArmorStats" | "shield" | "shieldStats" | "armorClassOptions" | "armorClassFormula" | "baseArmorClass" | "armorClass";

/** The base values of the worn pair and the Armor Class, from the choice of the user, if there is one. */
export function wornPairBase2014(choice: WornChoice2014 = {}): Pick<Base<Built2014>, WornPairKey> {
  const summary = (q: Reader<Built2014>): AcSummary2014 =>
    computeArmorClass2014({
      modifiers: q("abilityModifiers"),
      formulas: q("armorClassFormulas"),
      carriedArmors: q("carriedArmors"),
      bonuses: q("acBonuses"),
      choice,
    });
  const statsOf = (q: Reader<Built2014>, key: string | null) => q("carriedArmors").findLast((armor) => armor.key === key) ?? null;
  return {
    wornArmor: m2014.derived(AC_DEPS, (q) => summary(q).armor),
    wornArmorStats: m2014.derived(["wornArmor", "carriedArmors"], (q) => statsOf(q, q("wornArmor"))),
    shield: m2014.derived(AC_DEPS, (q) => summary(q).shield),
    shieldStats: m2014.derived(["shield", "carriedArmors"], (q) => statsOf(q, q("shield"))),
    armorClassOptions: m2014.derived(AC_DEPS, (q) => summary(q).options),
    armorClassFormula: m2014.derived(AC_DEPS, (q) => summary(q).bestKey),
    baseArmorClass: m2014.derived(AC_DEPS, (q) => summary(q).baseAc),
    armorClass: m2014.derived(AC_DEPS, (q) => summary(q).armorClass),
  };
}
