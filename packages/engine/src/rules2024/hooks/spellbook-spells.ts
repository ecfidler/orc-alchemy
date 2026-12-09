// The hook `spellbook-spells`: extra spells added to a class's spellbook at
// class levels, for example Evocation Savant of the Evoker (SRD 5.2.1 p82).
// Increases `spellbook.count` and opens a choice of class spells (optionally
// filtered by school) stored at its own ref under the class.

import { z } from "zod";
import { ContentReference, SPELL_SCHOOLS } from "../../format/schema.ts";
import { spellbookSpellsParts } from "../spellbook.ts";
import { defineHook } from "./hook.ts";

const Step = z.tuple([z.int().min(1).max(20), z.int().min(1)]);

export const spellbookSpellsHook = defineHook({
  name: "spellbook-spells",
  args: z.strictObject({
    name: z.string().min(1),
    /** The class whose spellbook gets the spells. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    /** When set, only spells of this school are offered. */
    school: z.enum(SPELL_SCHOOLS).optional(),
    /** `[classLevel, totalCount]` pairs, lowest class level first. */
    counts: z
      .array(Step)
      .min(1)
      .refine((steps) => steps.every((step, i) => i === 0 || step[0] > steps[i - 1][0]), "The steps go from the lowest class level to the highest"),
  }),
  apply: ({ name, class: classRef, school, counts }, call) =>
    spellbookSpellsParts(call.content, call.record, classRef ?? call.record, { name, school, counts }),
});
