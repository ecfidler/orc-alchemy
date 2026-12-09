// The hook `jack-of-all-trades`: adds half the Proficiency Bonus (rounded
// down) to ability checks that use a skill proficiency the character lacks
// (SRD 5.2.1 p32). In 2024 rules, this applies to non-proficient skill checks
// only, not to Initiative or other non-skill checks.

import { z } from "zod";
import { ADD_ORDER, m, SKILLS, type Skill } from "../built.ts";
import { defineHook } from "./hook.ts";

export const jackOfAllTradesHook = defineHook({
  name: "jack-of-all-trades",
  args: z.strictObject({
    /** The label of the bonus in the contributions. Default: "Jack of All Trades". */
    name: z.string().min(1).default("Jack of All Trades"),
  }),
  apply: ({ name }) => ({
    modifiers: [
      m.update(
        "skillBonuses",
        (bonuses, q) => {
          const half = Math.floor(q("proficiencyBonus") / 2);
          const proficient = new Set(q("skillProficiencies"));
          return Object.fromEntries((Object.keys(bonuses) as Skill[]).map((skill) => [skill, bonuses[skill] + (proficient.has(skill) ? 0 : half)])) as Record<
            Skill,
            number
          >;
        },
        // After the Proficiency Bonus and Expertise, as an `add`.
        {
          deps: ["skillProficiencies", "proficiencyBonus"],
          when: (q) => Math.floor(q("proficiencyBonus") / 2) > 0 && Object.keys(SKILLS).some((skill) => !q("skillProficiencies").includes(skill as Skill)),
          order: ADD_ORDER,
          name,
        },
      ),
    ],
    selections: [],
  }),
});
