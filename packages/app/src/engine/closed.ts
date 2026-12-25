// The closed entries of the box "Features & traits" (ORC-473, docs/design/features-and-traits.md "Closed entries" and
// "The record"): the value orc-alchemy.sheet/closed of the entity holds a list of the ids of the closed entries, groups
// and options. Only this file reads and writes it.
//
// The ids are the ids of features, of resources (the id of a resource group), of pick groups, and of the counts of the
// resources of the All tab (`shared/<key>` for a shared count). An id that no feature has now stays in the record. A
// value that is not a list reads as no closed entry. With no closed entry, the value goes.
import type { Entity2014 } from "./engine-2014.ts";
import { sheetValue, withSheetValue } from "./sheet-value.ts";

const CLOSED = "orc-alchemy.sheet/closed";

/**
 * The ids of the closed entries, in the order of the record. A value that is not a list gives none, and an item that is
 * not a string is left out. `idOf` gives the id of the engine for an id of an older record (currentId of
 * character-2014.ts); the next write stores it.
 */
export function closedIds(entity: Entity2014, idOf: (id: string) => string = (id) => id): string[] {
  const value = sheetValue(entity, CLOSED);
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && id !== "").map(idOf))];
}

/** Writes the ids of the closed entries: each id once, in their order. With no id the value goes. */
export function setClosedIds(entity: Entity2014, ids: Iterable<string>): Entity2014 {
  const unique = [...new Set(ids)].filter((id) => id !== "");
  return withSheetValue(entity, CLOSED, unique.length > 0 ? unique : undefined);
}
