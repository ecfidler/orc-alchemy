// The hook `expertise`: a choice of skills in which the character gains
// Expertise, for example the Rogue at levels 1 and 6 (SRD 5.2.1 p61). An
// option needs the proficiency in the skill, and a skill can have Expertise
// once (p182).

import { z } from "zod";
import { option, type Prereq, selection } from "../../core/template.ts";
import { type Built2024, m, SKILLS, type Skill } from "../built.ts";
import { notAlready, skillName } from "../choices.ts";
import { defineHook } from "./hook.ts";

function skillPrereqs(skill: Skill, name: string): Prereq<Built2024>[] {
  return [
    { label: `Proficiency in ${name}`, canChoose: (built) => built.skillProficiencies.includes(skill) },
    notAlready("Not Expertise already", (built) => built.expertise, skill),
  ];
}

const SkillKey = z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]]);

export const expertiseHook = defineHook({
  name: "expertise",
  args: z
    .strictObject({
      /** The number of skills. */
      count: z.int().min(1),
      /** The skills that the choice offers, for example the six skills of Wizard Scholar (SRD 5.2.1 p78). Without it, every skill. */
      skills: z.array(SkillKey).min(1).optional(),
      /** The name of the choice. Default: "Expertise". */
      name: z.string().min(1).optional(),
    })
    .refine(({ count, skills }) => !skills || count <= skills.length, "count cannot exceed the number of skills"),
  apply: ({ count, skills, name }, call) => {
    const list = skills ?? (Object.keys(SKILLS) as Skill[]);
    return {
      modifiers: [],
      selections: [
        selection<Built2024>({
          name: name ?? "Expertise",
          min: count,
          max: count,
          options: list.map((skill) => {
            const label = skillName(call.content, skill);
            return option<Built2024>({ key: skill, name: label, modifiers: [m.push("expertise", skill)], prereqs: skillPrereqs(skill, label) });
          }),
        }),
      ],
    };
  },
});
