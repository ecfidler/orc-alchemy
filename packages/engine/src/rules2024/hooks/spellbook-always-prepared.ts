// The hook `spellbook-always-prepared`: a choice of spells of a given level
// from a class's spellbook that are always prepared with free casts, such as
// Spell Mastery (SRD 5.2.1 p79) and Signature Spells (p80).

import { z } from "zod";
import { ContentReference, Recovery } from "../../format/schema.ts";
import { spellbookAlwaysPreparedParts } from "../spellbook.ts";
import { defineHook } from "./hook.ts";

export const spellbookAlwaysPreparedHook = defineHook({
  name: "spellbook-always-prepared",
  args: z.strictObject({
    name: z.string().min(1),
    /** The class whose spellbook is checked. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    count: z.int().min(1).default(1),
    level: z.int().min(1).max(9),
    /** When set, only spells with this exact casting time are offered (for example "Action"). */
    castingTime: z.string().min(1).optional(),
    /** True when the spells can be cast at will at their lowest level without a spell slot. */
    atWill: z.boolean().default(false),
    /** The casts without a spell slot, when limited per rest. */
    uses: z.strictObject({ amount: z.union([z.int().min(1), z.literal("proficiency-bonus")]), recover: z.array(Recovery).min(1) }).optional(),
  }),
  apply: ({ class: classRef, ...rest }, call) => spellbookAlwaysPreparedParts(call.content, call.record, classRef ?? call.record, rest),
});
