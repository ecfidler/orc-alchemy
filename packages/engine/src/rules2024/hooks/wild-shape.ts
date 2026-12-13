// The hook `wild-shape`: the Beast Shapes table of the Druid Wild Shape
// (SRD 5.2.1 p42). At each class level from a row of the table, the
// character knows a number of Beast forms, up to a maximum Challenge Rating,
// and from a level the forms can have a Fly Speed. The sheet value
// `wildShape` is an object, and a `set` effect needs a constant or a number,
// so the rule is a hook. The uses of Wild Shape are a `uses` effect of the
// class record. The choice of the forms is the `wild-shape-forms` hook (ORC-236).

import { z } from "zod";
import { ContentReference } from "../../format/schema.ts";
import { m } from "../built.ts";
import { defineHook } from "./hook.ts";

const Shape = z.strictObject({
  /** The class level of the row. */
  level: z.int().min(1).max(20),
  knownForms: z.int().min(1),
  /** For example 0.25 for CR 1/4. */
  maxChallengeRating: z.number().min(0),
  flySpeed: z.boolean(),
});

export const wildShapeHook = defineHook({
  name: "wild-shape",
  args: z.strictObject({
    /** The rows, the lowest class level first. */
    shapes: z
      .array(Shape)
      .min(1)
      .refine((shapes) => shapes.every((shape, i) => i === 0 || shape.level > shapes[i - 1].level), "The rows go from the lowest class level to the highest"),
    /** The class whose level picks the row. Without it, the record that calls the hook. */
    class: ContentReference.optional(),
  }),
  apply: ({ shapes, class: classRef }, call) => {
    const of = classRef ?? call.record;
    return {
      modifiers: [
        m.set(
          "wildShape",
          (q) => {
            const level = q("classLevels")[of] ?? 0;
            const row = shapes.findLast((shape) => shape.level <= level);
            return row ? { knownForms: row.knownForms, maxChallengeRating: row.maxChallengeRating, flySpeed: row.flySpeed, forms: [] } : null;
          },
          { deps: ["classLevels"], name: "Wild Shape" },
        ),
      ],
      selections: [],
    };
  },
});
