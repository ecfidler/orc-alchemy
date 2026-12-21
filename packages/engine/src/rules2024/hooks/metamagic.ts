// The hook `metamagic`: the Metamagic options of a Sorcerer (SRD 5.2.1 p66).
// The data cannot list the options, because a homebrew pack can add
// Metamagic records. Each call adds its count to one pool, so levels 2, 10,
// and 17 add up to 2, 4, and 6 distinct options, and a player can replace
// an option on a Sorcerer level by changing the selection.

import { z } from "zod";
import { option, selection } from "../../core/template.ts";
import { type Built2024, m } from "../built.ts";
import { recordsOf } from "../content.ts";
import { defineHook } from "./hook.ts";

export const metamagicHook = defineHook({
  name: "metamagic",
  args: z.strictObject({
    /** The number of Metamagic options that this call adds to the pool. */
    count: z.int().min(1),
  }),
  apply: ({ count }, call) => ({
    modifiers: [],
    selections: [
      selection<Built2024>({
        name: "Metamagic",
        ref: ["metamagic"],
        min: count,
        max: count,
        multiselect: true,
        tags: ["metamagic"],
        options: recordsOf(call.content, "metamagic").map(({ reference, record }) =>
          option<Built2024>({
            key: reference,
            name: record.name,
            ...(record.description ? { help: record.description } : {}),
            modifiers: [m.push("metamagic", reference)],
          }),
        ),
      }),
    ],
  }),
});
