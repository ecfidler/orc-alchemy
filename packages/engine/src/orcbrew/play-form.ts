// The check of a form that comes from a file or from storage. The two read it
// in the same way: a form that is not valid is no form.
// Spec: docs/design/wild-shape.md ("The form in the play state").

import { z } from "zod";
import { MonsterRecord2014Schema } from "../format/srd51-monster-schema.ts";
import { FORM_SOURCES, type PlayForm } from "../play/state.ts";
import { ABILITIES_2014 } from "../rules2014/constants.ts";

// The play state and the values of a file have these parts too (character-schema.ts).
export const Count = z.int().min(0);
export const KeyOrNone = z.string().min(1).nullable();
/** An armor and a shield by their keys. */
export const WornPair = z.object({ armor: KeyOrNone, shield: KeyOrNone });

const Form: z.ZodType<PlayForm> = z.object({
  source: z.enum(FORM_SOURCES),
  creature: MonsterRecord2014Schema,
  ownCast: z.literal(true).optional(),
  lasting: z.literal(true).optional(),
  keeps: z.array(z.enum(ABILITIES_2014)).optional(),
  // A form ends at 0 hit points, so none has 0.
  currentHp: z.int().min(1).nullable(),
  hitDiceSpent: Count,
  unmerged: z.array(z.string().min(1)),
  spent: z.record(z.string(), Count),
  shownAc: z.union([z.literal("form"), WornPair]).optional(),
});

/** The play state with its form when that is valid, and else with no key `form`. */
export function withValidForm<P extends { form?: unknown }>({ form, ...play }: P): Omit<P, "form"> & { form?: PlayForm } {
  const valid = form === undefined ? undefined : Form.safeParse(form).data;
  return valid ? { ...play, form: valid } : play;
}
