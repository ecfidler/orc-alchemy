// The hook `speed`: grants a special movement speed (`climb`, `swim`, `fly`,
// or `burrow`) or sets a floor on walking speed (`walk`), for example Winged
// Boots, Ring of Swimming, or Boots of Striding and Springing.

import { z } from "zod";
import { ADD_ORDER, m, SPEED_KINDS } from "../built.ts";
import { defineHook } from "./hook.ts";

export const speedHook = defineHook({
  name: "speed",
  args: z
    .strictObject({
      kind: z.enum(SPEED_KINDS),
      feet: z.int().min(1).optional(),
      equalToWalk: z.boolean().optional(),
      minimum: z.boolean().optional(),
    })
    .refine((args) => (args.feet !== undefined) !== (args.equalToWalk === true), "set exactly one of feet or equalToWalk")
    .refine((args) => args.equalToWalk !== true || args.kind !== "walk", "equalToWalk is for special speeds, not walk")
    .refine((args) => args.minimum === undefined || args.kind === "walk", "minimum is for walk speed only"),
  apply: ({ kind, feet, equalToWalk, minimum }) => {
    if (kind === "walk") {
      const value = feet as number;
      if (minimum === false) return { modifiers: [m.set("speed", value)], selections: [] };
      // Runs after ADD_ORDER so the floor overrides armor Strength penalties and never lowers a faster speed.
      return { modifiers: [m.update("speed", (current) => Math.max(current, value), { order: ADD_ORDER + 1 })], selections: [] };
    }
    return {
      modifiers: [
        m.update(
          "speeds",
          (current, q) => {
            const value = equalToWalk ? q("speed") : (feet as number);
            return { ...current, [kind]: Math.max(current[kind] ?? 0, value) };
          },
          { deps: equalToWalk ? ["speed"] : [] },
        ),
      ],
      selections: [],
    };
  },
});
