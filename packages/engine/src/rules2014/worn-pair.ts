// The worn pair of a 2014 character: the equipped armor and shield, and the Armor Class that they give (ORC-571,
// docs/design/inventory.md "Equipped" and "How the app reads a saved character").

import { chosenOptions } from "../core/entity.ts";
import type { Base, Reader } from "../core/modifiers.ts";
import { setValue } from "../core/mutations.ts";
import { type Built2014, type Entity2014, m2014, type WornPair2014 } from "./built.ts";
import { type AcSummary2014, computeArmorClass2014, type WornChoice2014 } from "./combat.ts";
import { readItemValue2014 } from "./item-facts.ts";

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

/**
 * Equips an armor and a shield, null for none: the pair of an option in `armorClassOptions`, or the pair after an equip.
 * The old AC pick goes. The flag of each stored magic armor follows, also its attunement. The items stay in the inventory.
 */
export function setWornPair(entity: Entity2014, { armor, shield }: WornPair2014): Entity2014 {
  const selections = entity.selections.map((selection) => {
    if (selection.key !== "magic-armor") return selection;
    const options = chosenOptions(selection).map((option) => {
      const equipped = option.key === armor || option.key === shield;
      const value = readItemValue2014(option.value);
      // An armor that needs attunement and has no flag is not in use, thus the flag is always written.
      return value.equipped === equipped ? option : { ...option, value: { ...value, equipped } };
    });
    return { key: selection.key, options };
  });
  const worn = setValue(setValue({ ...entity, selections }, "wornArmor", armor), "wieldedShield", shield);
  return setValue(worn, "acPick", undefined);
}
