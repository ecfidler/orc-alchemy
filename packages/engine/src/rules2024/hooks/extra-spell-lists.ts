// The hook `extra-spell-lists`: widens a class's prepared spells selection to
// include leveled spells from additional class spell lists, for example Bard
// Magical Secrets at level 10 (SRD 5.2.1 p33). The rules are in ../spellcasting.ts.

import { z } from "zod";
import { ContentReference } from "../../format/schema.ts";
import { extraSpellListParts } from "../spellcasting.ts";
import { defineHook } from "./hook.ts";

export const extraSpellListsHook = defineHook({
  name: "extra-spell-lists",
  args: z.strictObject({
    /** The class whose prepared spells selection is widened. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    /** The class references whose spell lists are added, for example Cleric, Druid, and Wizard. */
    lists: z.array(ContentReference).min(1),
  }),
  apply: ({ class: classRef, lists }, call) => extraSpellListParts(call.content, call.record, classRef ?? call.record, lists),
});
