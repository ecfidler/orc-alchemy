// The hook `slot-recovery`: a trait that gives back spell slots once per Long
// Rest, when the character finishes a Short Rest: Arcane Recovery (SRD 5.2.1
// p78) and Natural Recovery (p46). The play-state rules read the sheet value
// `shortRestRecoveries`, thus no rule reads the name of a trait.

import { z } from "zod";
import { ContentKey, ContentReference } from "../../format/schema.ts";
import { m } from "../built.ts";
import { defineHook } from "./hook.ts";

export const slotRecoveryHook = defineHook({
  name: "slot-recovery",
  args: z.strictObject({
    /** The key of the trait of the record, for example `arcane-recovery`. */
    trait: ContentKey,
    /** The class whose level sets the limit. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
  }),
  apply: ({ trait, class: classRef }, call) => ({
    modifiers: [m.push("shortRestRecoveries", { featureId: `${call.record}/${trait}`, classKey: classRef ?? call.record })],
    selections: [],
  }),
});
