// The hook `unarmed-strike`: modifies the Unarmed Strike attack line (die,
// damage type, attack bonus, and damage bonus), optionally gated by a
// condition, for example Demon Armor (1d8 Slashing, +1/+1 while wearing armor).

import { z } from "zod";
import type { Key } from "../../core/modifiers.ts";
import { Condition, ContentReference } from "../../format/schema.ts";
import { type Built2024, m, type UnarmedStrikeModifier } from "../built.ts";
import { findRecord } from "../content.ts";
import { compileHookCondition, fromReader, RecordError } from "../record-values.ts";
import { defineHook } from "./hook.ts";

export const unarmedStrikeHook = defineHook({
  name: "unarmed-strike",
  args: z.strictObject({
    die: z.int().min(1).optional(),
    damageType: ContentReference.optional(),
    attackBonus: z.int().default(0),
    damageBonus: z.int().default(0),
    when: Condition.optional(),
  }),
  apply: ({ die, damageType, attackBonus, damageBonus, when }, call) => {
    if (damageType !== undefined && !findRecord(call.content, "damageTypes", damageType)) {
      throw new RecordError(call.record, ["effects"], `no damage type "${damageType}" is loaded`);
    }
    const entry: UnarmedStrikeModifier = {
      ...(die !== undefined ? { die } : {}),
      ...(damageType !== undefined ? { damageType } : {}),
      ...(attackBonus !== 0 ? { attackBonus } : {}),
      ...(damageBonus !== 0 ? { damageBonus } : {}),
      source: call.record,
    };
    const gate = when ? compileHookCondition(call, when, ["effects", "args", "when"]) : undefined;
    return {
      modifiers: [m.push("unarmedStrikes", entry, gate ? { deps: gate.deps as Key<Built2024>[], when: (q) => gate.get(fromReader(q)) } : {})],
      selections: [],
    };
  },
});
