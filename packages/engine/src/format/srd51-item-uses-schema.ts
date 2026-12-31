// Schemas for the uses and charges of a 2014 (SRD 5.1) item (ORC-527).

import { z } from "zod";
import { FORM_SOURCES } from "../play/state.ts";
import { Ability } from "./schema.ts";
import { ItemRecharge } from "./srd51-class-schema.ts";

/** Recovery rule on recharge: `"all"`, a fixed integer, or a dice roll such as `"1d6 + 1"`. */
export const ItemRecover = z.union([z.literal("all"), z.int().min(0), z.string().min(1)]);
export type ItemRecover = z.infer<typeof ItemRecover>;

/** Charge cost of one item option: fixed count, player-chosen count, or bounded range. A stored "choice" of the app reads as "chosen". */
export const ItemUseCost = z.union([
  z.int().min(0),
  z.literal("chosen"),
  z.literal("choice").transform(() => "chosen" as const),
  z.strictObject({ min: z.int().min(1), max: z.int().min(1).optional() }),
]);
export type ItemUseCost = z.infer<typeof ItemUseCost>;

/** Independent use pool owned by a single item option (for example Ivory Goats or Rod of Lordly Might). */
export const ItemOptionUses = z.strictObject({
  amount: z.int().min(0),
  recharge: ItemRecharge,
  recover: ItemRecover.optional(),
});
export type ItemOptionUses = z.infer<typeof ItemOptionUses>;

/** The form that an option gives the wearer of its item: the creature by its key, the spell, and the abilities that stay the normal ones (ORC-666). */
export const ItemOptionForm = z.strictObject({
  creature: z.string().min(1),
  spell: z.enum(FORM_SOURCES).exclude(["wild-shape"]),
  keeps: z.array(Ability).optional(),
});
export type ItemOptionForm = z.infer<typeof ItemOptionForm>;

/** One named action or spell option on an item with uses. */
export const ItemUseOption = z.strictObject({
  name: z.string().min(1),
  cost: ItemUseCost.optional(),
  uses: ItemOptionUses.optional(),
  note: z.string().min(1).optional(),
  form: ItemOptionForm.optional(),
});
export type ItemUseOption = z.infer<typeof ItemUseOption>;

/**
 * Uses and recharge metadata for an SRD 5.1 magic item or piece of gear. Uses with an amount have a unit, a recharge and
 * a recovery too. Uses with no amount have only options, each with its own uses or cost.
 */
export const ItemUses = z
  .strictObject({
    unit: z.string().min(1).optional(),
    amount: z.int().min(0).optional(),
    recharge: ItemRecharge.optional(),
    recover: ItemRecover.optional(),
    options: z.array(ItemUseOption).min(1).optional(),
  })
  .superRefine((uses, ctx) => {
    if (uses.amount === undefined) {
      if (!uses.options) ctx.addIssue({ code: "custom", path: ["amount"], message: "Uses need an amount or options" });
      return;
    }
    for (const field of ["unit", "recharge", "recover"] as const) {
      if (uses[field] === undefined) ctx.addIssue({ code: "custom", path: [field], message: `Uses with an amount need "${field}"` });
    }
  });
export type ItemUses = z.infer<typeof ItemUses>;
