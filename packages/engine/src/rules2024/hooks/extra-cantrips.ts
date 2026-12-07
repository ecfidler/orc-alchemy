// The hook `extra-cantrips`: more cantrips of a class list than the
// Cantrips column of the class table, for example the Thaumaturge of the
// Cleric Divine Order (SRD 5.2.1 p37). The class needs the hook
// `spellcasting`. The rules are in ../spellcasting.ts.

import { z } from "zod";
import { ContentReference } from "../../format/schema.ts";
import { extraCantripParts } from "../spellcasting.ts";
import { defineHook } from "./hook.ts";

export const extraCantripsHook = defineHook({
  name: "extra-cantrips",
  args: z.strictObject({
    /** The label of the change of the Cantrips count, for example "Thaumaturge". */
    name: z.string().min(1),
    /** The class of the list. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    count: z.int().min(1).default(1),
  }),
  apply: ({ name, class: classRef, count }, call) => extraCantripParts(call.content, classRef ?? call.record, count, name),
});
