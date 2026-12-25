// The uses and the mark "used up" of a custom magic item, which this app
// adds to the records of the old one.
// Spec: docs/design/inventory.md ("The source of the uses" and "The
// record").

import { ItemUses, type MagicItemRecord2014 } from "../../format/srd51-schema.ts";
import { isObject } from "../../format/zod-issues.ts";
import { plainValue } from "../display.ts";
import { isStoredMap, type StoredValue, tag } from "../stored.ts";
import { given, readAt, type StoredItem } from "./item.ts";

const USES = "orc-alchemy.items/uses";
const CONSUMED = "orc-alchemy.items/consumed";

type Plain = Record<string, unknown>;

/** The fields that the engine knows. The app keeps the others of a stored map, and they are no error. */
const known = (value: Plain, fields: readonly string[]): Plain =>
  Object.fromEntries(fields.filter((field) => value[field] != null).map((field) => [field, value[field]]));

function knownOption(option: unknown): unknown {
  if (!isObject(option)) return option;
  const read = known(option, ["name", "cost", "uses", "note"]);
  return isObject(read.uses) ? { ...read, uses: known(read.uses, ["amount", "recharge", "recover"]) } : read;
}

function asUses(value: StoredValue): ItemUses | undefined {
  const plain = plainValue(value);
  if (!isStoredMap(value) || !isObject(plain)) return undefined;
  const uses = known(plain, ["unit", "amount", "recharge", "recover", "options"]);
  return ItemUses.safeParse(Array.isArray(uses.options) ? { ...uses, options: uses.options.map(knownOption) } : uses).data;
}

/** The uses and "used up" of an item, under the keys that take the place of the SRD ones. */
export function magicItemUses(item: StoredItem): Pick<MagicItemRecord2014, typeof USES | typeof CONSUMED> {
  const consumed = item.data[tag(CONSUMED)];
  return {
    ...given(USES, readAt(item, [tag(USES)], "a complete set of uses", asUses)),
    ...(typeof consumed === "boolean" ? { [CONSUMED]: consumed } : {}),
  };
}
