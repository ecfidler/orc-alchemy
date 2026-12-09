// The hook `memorize-spell`: lets a spellbook caster replace prepared spells
// from the spellbook on a Short Rest, as with the Wizard's Memorize Spell at
// level 5 (SRD 5.2.1 p79).

import { z } from "zod";
import { ContentReference } from "../../format/schema.ts";
import { memorizeSpellParts } from "../spellbook.ts";
import { defineHook } from "./hook.ts";

export const memorizeSpellHook = defineHook({
  name: "memorize-spell",
  args: z.strictObject({
    name: z.string().min(1).default("Memorize Spell"),
    /** The class whose spellbook gains the swap. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    count: z.int().min(1).default(1),
  }),
  apply: ({ name, class: classRef, count }, call) => memorizeSpellParts(call.content, call.record, classRef ?? call.record, count, name),
});
