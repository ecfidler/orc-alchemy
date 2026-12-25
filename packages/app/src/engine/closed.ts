// The closed entries of the box "Features & traits" (ORC-473, docs/design/features-and-traits.md "Closed entries" and
// "The record"): the key orc-alchemy.sheet/closed holds a vector of the ids of the closed entries, groups and options.
// Only this file reads and writes the key.
//
// The ids are the ids of features, of resources (the id of a resource group), of pick groups, and of the counts of the
// resources of the All tab (`shared/<key>` for a shared count). An id that no feature has now stays in the record. A
// value that is not a vector reads as no closed entry. With no closed entry, the key goes.
import type { Engine, StrictEntity } from "./engine.ts";
import { escapeKey, stored, unescapeKey } from "./play.ts";

/** The key, as setValue takes it. */
const CLOSED = "orc-alchemy.sheet/closed";

/**
 * The ids of the closed entries, in the order of the record. A value that is not a vector gives none, and an item that is
 * not a string is left out. `idOf` gives the id of the engine for an id of an older record (currentId of
 * character-2014.ts); the next write stores it.
 */
export function closedIds(entity: StrictEntity, idOf: (id: string) => string = (id) => id): string[] {
  const value = stored(entity, CLOSED);
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === "string" && id !== "").map((id) => idOf(unescapeKey(id)));
  return [...new Set(ids)];
}

/** Writes the ids of the closed entries: each id once, in their order. With no id the key goes. */
export function setClosedIds(e: Engine, entity: StrictEntity, ids: Iterable<string>) {
  const unique = [...new Set(ids)].filter((id) => id !== "");
  return e.setValue(entity, CLOSED, unique.length > 0 ? unique.map(escapeKey) : null);
}
