// The hook `save-bonus`: a bonus to saving throws, for example the Paladin's
// Aura of Protection: the Charisma modifier, minimum +1, to all saving throws
// (SRD 5.2.1 p55). The bonus is a value of the content format. The sheet value
// `saveBonuses` is a record, and an `add` effect needs a number, so the rule
// is a hook.

import { z } from "zod";
import type { Key } from "../../core/modifiers.ts";
import { ABILITY_KEYS, Ability, Value } from "../../format/schema.ts";
import { ADD_ORDER, type Built2024, m } from "../built.ts";
import { compileHookNumber, fromReader } from "../record-values.ts";
import { defineHook } from "./hook.ts";

export const saveBonusHook = defineHook({
  name: "save-bonus",
  args: z.strictObject({
    /** The label of the bonus in the contributions. */
    name: z.string().min(1),
    /** The abilities whose saving throws get the bonus. Without it, all six abilities. */
    abilities: z.array(Ability).min(1).optional(),
    /** A number, or a value form, for example `{ "sum": [{ "read": "abilityModifiers", "entry": "cha" }], "min": 1 }`. */
    bonus: Value,
  }),
  apply: ({ name, abilities, bonus }, call) => {
    const targets = abilities ?? ABILITY_KEYS;
    const value = compileHookNumber(call, bonus, ["args", "bonus"]);
    return {
      modifiers: [
        m.update(
          "saveBonuses",
          (bonuses, q) => {
            const amount = value.get(fromReader(q));
            return { ...bonuses, ...Object.fromEntries(targets.map((ability) => [ability, bonuses[ability] + amount])) };
          },
          // After the Proficiency Bonus, as an `add`.
          { deps: value.deps as Key<Built2024>[], order: ADD_ORDER, name },
        ),
      ],
      selections: [],
    };
  },
});
