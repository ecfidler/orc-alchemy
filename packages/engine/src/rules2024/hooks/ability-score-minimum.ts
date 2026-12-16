// The hook `ability-score-minimum`: sets a floor on one ability score, for
// example Gauntlets of Ogre Power (Strength 19) or Headband of Intellect
// (Intelligence 19). The floor applies after ability increases, and has no
// effect when the score is already at or above the minimum.

import { z } from "zod";
import { Ability } from "../../format/schema.ts";
import { m } from "../built.ts";
import { defineHook } from "./hook.ts";

export const abilityScoreMinimumHook = defineHook({
  name: "ability-score-minimum",
  args: z.strictObject({
    ability: Ability,
    minimum: z.int().min(1).max(30),
  }),
  apply: ({ ability, minimum }, call) => ({
    modifiers: [m.push("abilityMinimums", { ability, minimum, source: call.record })],
    selections: [],
  }),
});
