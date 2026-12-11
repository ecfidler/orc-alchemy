// The hook `armor-class`: a feature gives another way to calculate the base
// Armor Class without armor, for example Unarmored Defense (SRD 5.2.1 p28,
// p50). A character uses one base calculation (p177). The engine takes the
// best formula that applies, in `armorClassFormula`, and only that formula
// gives `baseArmorClass`.

import { z } from "zod";
import { Ability } from "../../format/schema.ts";
import { type ArmorClassFormula, formulaModifier, m, traitKey } from "../built.ts";
import { defineHook } from "./hook.ts";

const UNARMORED_DEFENSE = "Unarmored Defense";

export const armorClassHook = defineHook({
  name: "armor-class",
  args: z.strictObject({
    /** The name in the contributions, for example "Unarmored Defense". */
    name: z.string().min(1),
    base: z.int(),
    /** The abilities whose modifiers the formula adds. */
    abilities: z.array(Ability).default([]),
    /** False when the formula does not apply with a Shield. */
    shield: z.boolean().default(true),
  }),
  apply: (args, call) => {
    const formula: ArmorClassFormula = { key: traitKey(call.record, args.name), ...args };
    // SRD 5.2.1 p25: "If you already have the Unarmored Defense feature, you can't gain it again from another class."
    const addFormula =
      args.name === UNARMORED_DEFENSE
        ? m.update("armorClassFormulas", (formulas) => (formulas.some((f) => f.name === UNARMORED_DEFENSE) ? formulas : [...formulas, formula]))
        : m.push("armorClassFormulas", formula);
    return { modifiers: [addFormula, formulaModifier(formula)], selections: [] };
  },
});
