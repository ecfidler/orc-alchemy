// The facts that the user added to the items of an old record. A part that is
// not valid is left out, and the parts beside it stay, as the app reads them.
// Spec: docs/design/inventory.md ("The record").

import { z } from "zod";
import { isObject } from "../format/zod-issues.ts";
import type { ItemFacts2014, ItemFactsMap2014, ItemUsesFacts2014, PickedFacts2014 } from "../rules2014/built.ts";
import { Amount, OptionCost, Recover, Text } from "./character-schema.ts";
import { safeInteger } from "./strict-parts.ts";

/** Reads a part. Undefined for one that is not valid. */
type Read = (value: unknown) => unknown;

const as =
  (schema: z.ZodType): Read =>
  (value) =>
    schema.safeParse(value).data;

/** The valid parts of an object, or undefined for none. */
function partsWith(value: unknown, readers: Readonly<Record<string, Read>>): Record<string, unknown> | undefined {
  if (!isObject(value)) return undefined;
  const parts = Object.entries(readers).flatMap(([key, read]) => {
    const part = read(value[key]);
    return part === undefined ? [] : [[key, part] as const];
  });
  return parts.length > 0 ? Object.fromEntries(parts) : undefined;
}

const RECHARGE = { amount: as(Amount), recharge: as(Text), recover: as(Recover) };

/** The own uses of an option. Without an amount there are none. */
function readOwnUses(value: unknown) {
  const uses = partsWith(value, RECHARGE);
  return uses?.amount === undefined ? undefined : uses;
}

/** The options with a name. */
function readOptions(value: unknown) {
  const options = (Array.isArray(value) ? value : []).flatMap((option) => {
    const parts = partsWith(option, { name: as(Text), cost: as(OptionCost), uses: readOwnUses });
    return parts?.name === undefined ? [] : [parts];
  });
  return options.length > 0 ? options : undefined;
}

const readQuantity: Read = (value) => {
  const amount = Amount.safeParse(value).data;
  return amount === undefined ? undefined : safeInteger(amount);
};

const FACTS = {
  notes: as(z.string()),
  uses: (value) => partsWith(value, { unit: as(Text), ...RECHARGE, options: readOptions } satisfies Record<keyof ItemUsesFacts2014, Read>),
  consumable: as(z.boolean()),
  weight: as(Amount),
  cost: as(Amount),
  picked: (value) =>
    partsWith(value, { quantity: readQuantity, equipped: as(z.boolean()), removed: as(z.boolean()) } satisfies Record<keyof PickedFacts2014, Read>),
} satisfies Record<keyof ItemFacts2014, Read>;

/** The valid facts of the items, by the identity of each item. */
export function readItemFacts(value: unknown): ItemFactsMap2014 {
  const items = Object.entries(isObject(value) ? value : {}).flatMap(([identity, facts]) => {
    const parts = partsWith(facts, FACTS);
    return parts ? [[identity, parts as ItemFacts2014] as const] : [];
  });
  return Object.fromEntries(items);
}
