// The hook `skill-bonus`: a bonus to the checks of some skills, for example
// the Thaumaturge of the Cleric Divine Order: the Wisdom modifier, minimum
// +1, to Intelligence (Arcana or Religion) checks (SRD 5.2.1 p37). The bonus
// is a value of the content format. The sheet value `skillBonuses` is a
// record, and an `add` effect needs a number, so the rule is a hook.

import { z } from "zod";
import type { Key } from "../../core/modifiers.ts";
import { Value } from "../../format/schema.ts";
import { ADD_ORDER, type Built2024, m, SKILLS, type Skill } from "../built.ts";
import { compileNumber, fromReader } from "../record-values.ts";
import { defineHook } from "./hook.ts";

const SkillKey = z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]]);

export const skillBonusHook = defineHook({
  name: "skill-bonus",
  args: z.strictObject({
    /** The label of the bonus in the contributions. */
    name: z.string().min(1),
    skills: z.array(SkillKey).min(1),
    /** A number, or a value form, for example `{ "sum": [{ "read": "abilityModifiers", "entry": "wis" }], "min": 1 }`. */
    bonus: Value,
  }),
  apply: ({ name, skills, bonus }, call) => {
    const value = compileNumber({ record: call.record, content: call.content, traits: [], uses: new Map(), via: [] }, bonus, ["args", "bonus"]);
    return {
      modifiers: [
        m.update(
          "skillBonuses",
          (bonuses, q) => {
            const amount = value.get(fromReader(q));
            return { ...bonuses, ...Object.fromEntries(skills.map((skill) => [skill, bonuses[skill] + amount])) };
          },
          // After the Proficiency Bonus and Expertise, as an `add`.
          { deps: value.deps as Key<Built2024>[], order: ADD_ORDER, name },
        ),
      ],
      selections: [],
    };
  },
});
