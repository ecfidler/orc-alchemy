// The hook `ability-minimum-boost`: increases matching ability score floors
// from `abilityMinimums` up to `max`, for example Hammer of Thunderbolts
// adding +4 Strength (maximum 30) to a Belt of Giant Strength or Gauntlets of
// Ogre Power.

import { z } from "zod";
import { Ability, ContentReference } from "../../format/schema.ts";
import { m } from "../built.ts";
import { defineHook } from "./hook.ts";

export const abilityMinimumBoostHook = defineHook({
  name: "ability-minimum-boost",
  args: z.strictObject({
    ability: Ability,
    amount: z.int().min(1),
    max: z.int().min(1).max(30).default(30),
    /** Record references whose `abilityMinimums` entries receive the boost. */
    sources: z.array(ContentReference).min(1),
  }),
  apply: ({ ability, amount, max, sources }, call) => ({
    modifiers: [m.push("abilityMinimumBoosts", { ability, amount, max, sources, source: call.record })],
    selections: [],
  }),
});
