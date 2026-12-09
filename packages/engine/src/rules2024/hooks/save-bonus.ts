// The hook `save-bonus`: a bonus to saving throws, for example the Paladin's
// Aura of Protection: the Charisma modifier, minimum +1, to all saving throws
// (SRD 5.2.1 p55). The bonus is a value of the content format. The sheet value
// `saveBonuses` is a record, and an `add` effect needs a number, so the rule
// is a hook.

import { z } from "zod";
import { ABILITY_KEYS, Ability, Value } from "../../format/schema.ts";
import { defineHook, recordBonusParts } from "./hook.ts";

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
  apply: ({ name, abilities, bonus }, call) => recordBonusParts("saveBonuses", abilities ?? ABILITY_KEYS, bonus, name, call),
});
