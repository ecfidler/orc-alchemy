// What the parts of the magic item converter share: the names of the stored
// fields, and the readers of their values.
// Spec: docs/design/2014-engine.md ("Legacy DMV character and magic-item
// import/export").

import { MAGIC_ITEM_NAMESPACE } from "../content.ts";
import { anyItems, tag } from "../stored.ts";
import { asInt, asKey, readAt, readValue, type StoredItem } from "./item.ts";

/** The stored key of a field of a magic item. */
export const itemField = (field: string): string => tag(`${MAGIC_ITEM_NAMESPACE}${field}`);

/** The keys in the vector, the set or the list at a field, each one time. */
export function keysIn(item: StoredItem, field: string): string[] {
  const path = [itemField(field)];
  const values = readAt(item, path, "a list", anyItems) ?? [];
  return [...new Set(values.flatMap((value, i) => readValue(item, [...path, i], value, "a key", asKey) ?? []))];
}

/** The number at a field, or undefined for no value and for 0, which changes nothing. */
export const bonusAt = (item: StoredItem, field: string): number | undefined => readAt(item, [itemField(field)], "a whole number", asInt) || undefined;
