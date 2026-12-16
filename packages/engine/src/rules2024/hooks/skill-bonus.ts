// The hook `skill-bonus`: a bonus to the checks of some skills, for example
// the Thaumaturge of the Cleric Divine Order: the Wisdom modifier, minimum
// +1, to Intelligence (Arcana or Religion) checks (SRD 5.2.1 p37). The bonus
// is a value of the content format. The sheet value `skillBonuses` is a
// record, and an `add` effect needs a number, so the rule is a hook.

import { z } from "zod";
import { SKILL_KEYS, Value } from "../../format/schema.ts";
import { defineHook, recordBonusParts, SkillKey } from "./hook.ts";

export const skillBonusHook = defineHook({
  name: "skill-bonus",
  args: z.strictObject({
    /** The label of the bonus in the contributions. */
    name: z.string().min(1),
    /** The skills whose checks get the bonus. Without it, all 18 skills. */
    skills: z.array(SkillKey).min(1).optional(),
    /** A number, or a value form, for example `{ "sum": [{ "read": "abilityModifiers", "entry": "wis" }], "min": 1 }`. */
    bonus: Value,
  }),
  apply: ({ name, skills, bonus }, call) => recordBonusParts("skillBonuses", skills ?? SKILL_KEYS, bonus, name, call),
});
