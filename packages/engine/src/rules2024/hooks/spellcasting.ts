// The hook `spellcasting`: the Spellcasting feature of a caster class (SRD
// 5.2.1 p104 to p105). It goes in the `effects` of a class record. The
// arguments are the spellcasting ability, the slot progression, and when the
// player can change the cantrips and the prepared spells. The counts come
// from the `spellcasting` of the class table rows. The rules are in
// ../spellcasting.ts and ../spell-slots.ts.

import { z } from "zod";
import { Ability } from "../../format/schema.ts";
import { PROGRESSIONS } from "../spell-slots.ts";
import { SPELL_CHANGES, spellcastingParts } from "../spellcasting.ts";
import { defineHook } from "./hook.ts";

export const spellcastingHook = defineHook({
  name: "spellcasting",
  args: z.strictObject({
    ability: Ability,
    /** `full`, `half` (slots from level 1), or `pact` (Pact Magic). */
    progression: z.enum(PROGRESSIONS),
    /** When the player can replace a cantrip. Most classes: one on each class level. */
    cantripChange: z.enum(SPELL_CHANGES).default("level-one"),
    /** When the player can change the prepared spells. */
    preparedChange: z.enum(SPELL_CHANGES).default("level-one"),
  }),
  apply: (args, call) => spellcastingParts(call.content, call.record, args),
});
