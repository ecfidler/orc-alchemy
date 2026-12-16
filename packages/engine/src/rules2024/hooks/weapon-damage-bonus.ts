// The hook `weapon-damage-bonus`: adds a flat damage bonus to specific weapons
// in `weaponDamageBonuses`, for example Bracers of Archery (+2 damage with
// Longbows and Shortbows).

import { z } from "zod";
import { ContentReference, Value } from "../../format/schema.ts";
import { findRecord } from "../content.ts";
import { RecordError } from "../record-values.ts";
import { defineHook, recordBonusParts } from "./hook.ts";

export const weaponDamageBonusHook = defineHook({
  name: "weapon-damage-bonus",
  args: z.strictObject({
    /** The label of the bonus in the contributions. */
    name: z.string().min(1),
    /** The weapon references that get the damage bonus, for example `["srd52:longbow", "srd52:shortbow"]`. */
    weapons: z.array(ContentReference).min(1),
    /** A number, or a numeric value expression. */
    bonus: Value,
  }),
  apply: ({ name, weapons, bonus }, call) => {
    const uniqueWeapons = [...new Set(weapons)];
    for (const ref of uniqueWeapons) {
      if (!findRecord(call.content, "equipment", ref)?.weapon) {
        throw new RecordError(call.record, ["effects"], `no weapon "${ref}" is loaded`);
      }
    }
    return recordBonusParts("weaponDamageBonuses", uniqueWeapons, bonus, name, call);
  },
});
