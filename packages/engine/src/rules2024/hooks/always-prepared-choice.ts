// The hook `always-prepared-choice`: a choice of spells from one or more
// class spell lists that are always prepared with a class's spellcasting
// ability and capped by its highest slot level, for example College of Lore
// Magical Discoveries (SRD 5.2.1 p35). The rules are in ../spellcasting.ts.

import { z } from "zod";
import { ContentReference } from "../../format/schema.ts";
import { alwaysPreparedChoiceParts } from "../spellcasting.ts";
import { defineHook, SpellUses } from "./hook.ts";

export const alwaysPreparedChoiceHook = defineHook({
  name: "always-prepared-choice",
  args: z.strictObject({
    /** The name of the choice, for example "Magical Discoveries". */
    name: z.string().min(1),
    /** The class whose spellcasting ability and slot level cap the choice. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
    /** The class references whose spell lists are offered. Without it, every loaded spell is offered. */
    lists: z.array(ContentReference).min(1).optional(),
    /** How many spells the character chooses. */
    count: z.int().min(1).default(1),
    /** True when cantrips (level 0) can be chosen in addition to leveled spells. */
    includeCantrips: z.boolean().default(false),
    /** When set, offers only spells of this exact level and bypasses the class slot level cap (for example Mystic Arcanum or Pact of the Tome). */
    exactLevel: z.int().min(0).max(9).optional(),
    /** When true, offers only spells with the Ritual tag. */
    ritualOnly: z.boolean().optional(),
    /** Casts without a spell slot, when the feature grants them. */
    uses: SpellUses.optional(),
  }),
  apply: ({ class: classRef, ...rest }, call) => alwaysPreparedChoiceParts(call.content, call.record, classRef ?? call.record, rest),
});
